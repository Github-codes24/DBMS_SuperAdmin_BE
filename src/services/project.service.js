import { Types } from "mongoose";
import { Project } from "../models/project.model.js";
import { Role } from "../models/role.model.js";
import { User } from "../models/user.model.js";
import { Vendor } from "../models/vendor.model.js";
import { Counter } from "../models/counter.model.js";
import { httpError } from "../utils/http-error.util.js";
import { audit } from "./audit.service.js";
import { createModules } from "./module.service.js";
async function getNextProjectId() {
    const exists = await Counter.exists({ _id: "project" });
    if (!exists) {
        const all = await Project.find({ projectId: /^PID-\d+$/ })
            .select("projectId")
            .lean();
        const max = all.reduce((m, p) => Math.max(m, Number(p.projectId.slice(4))), 0);
        await Counter.updateOne({ _id: "project" }, { $setOnInsert: { seq: max } }, { upsert: true }).catch(() => { });
    }
    const c = await Counter.findOneAndUpdate({ _id: "project" }, { $inc: { seq: 1 } }, { new: true });
    return `PID-${String(c.seq).padStart(3, "0")}`;
}
function toProperName(val) {
    return String(val || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

export async function createProject(input) {
    const projectId = await getNextProjectId();
    const project = await Project.create({
        projectId,
        name: toProperName(input.name),
        description: input.description?.trim() ?? "",
        type: "tenant",
        createdBy: input.createdBy,
        panelLinks: input.panelLinks ?? [],
    });
    // NEW: create modules (and their permissions) for every panel
    const items = (input.panels ?? []).flatMap((p) => p.modules.map((m) => ({ ...m, panel: p.name })));
    if (items.length) {
        try {
            await createModules(String(project._id), items, input.createdBy);
        }
        catch (e) {
            await Project.deleteOne({ _id: project._id }); // createModules is transactional, so only the project needs removing
            throw e;
        }
    }
    if (Array.isArray(input.vendorIds) && input.vendorIds.length > 0) {
        const validVendorIds = input.vendorIds.filter((vid) => Types.ObjectId.isValid(vid));
        if (validVendorIds.length > 0) {
            await Vendor.updateMany({ _id: { $in: validVendorIds } }, { $addToSet: { projectIds: String(project._id) } });
        }
    }
    await audit("project.created", {
        actorId: input.createdBy,
        projectId: project._id,
        after: { projectId, name: project.name },
    });
    return project;
}
/** Project summary metrics across all projects (for dashboard metric cards). */
export async function getProjectStats() {
    const [tenantProjects, totalVendors] = await Promise.all([
        Project.find({ type: "tenant" }).select("panelLinks").lean(),
        Vendor.countDocuments(),
    ]);
    return {
        totalProjects: tenantProjects.length,
        totalPanels: tenantProjects.reduce((sum, p) => sum + (p.panelLinks?.length || 0), 0),
        totalVendors,
    };
}
/** Project management list: tenant projects only. Supports optional search. */
export async function getProjects(query) {
    const filter = { type: "tenant" };
    if (query?.search && query.search.trim()) {
        const s = query.search.trim();
        filter.$or = [
            { name: { $regex: s, $options: "i" } },
            { description: { $regex: s, $options: "i" } },
            { projectId: { $regex: s, $options: "i" } },
        ];
    }
    const projects = await Project.find(filter)
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 })
        .lean();
    if (!projects.length) return [];
    const pidStrings = projects.map((p) => String(p._id));
    const vendors = await Vendor.find({ projectIds: { $in: pidStrings } })
        .select("name email phoneNumber isActive projectIds")
        .lean();
    return projects.map((p) => {
        const pidStr = String(p._id);
        const assignedVendors = vendors
            .filter((v) => Array.isArray(v.projectIds) && v.projectIds.includes(pidStr))
            .map((v) => ({
            id: String(v._id),
            name: v.name,
            email: v.email,
            phoneNumber: v.phoneNumber ?? null,
            isActive: v.isActive ?? true,
        }));
        return {
            ...p,
            vendorIds: assignedVendors.map((v) => v.id),
            assignedVendors,
        };
    });
}
/** Get single tenant project details by ID or custom projectId */
export async function getProjectById(projectId) {
    const query = Types.ObjectId.isValid(projectId)
        ? { _id: projectId }
        : { projectId: projectId };
    const project = await Project.findOne(query)
        .populate("createdBy", "name email")
        .lean();
    if (!project)
        throw httpError(404, "PROJECT_NOT_FOUND", "Project not found");
    const pidStr = String(project._id);
    const vendors = await Vendor.find({ projectIds: pidStr })
        .select("name email phoneNumber isActive")
        .lean();
    const assignedVendors = vendors.map((v) => ({
        id: String(v._id),
        name: v.name,
        email: v.email,
        phoneNumber: v.phoneNumber ?? null,
        isActive: v.isActive ?? true,
    }));
    return {
        ...project,
        vendorIds: assignedVendors.map((v) => v.id),
        assignedVendors,
    };
}
/** Feeds the platform dropdown: every project with its roles. */
export async function getProjectsWithRoles() {
    const [projects, roles] = await Promise.all([
        Project.find().select("projectId name type").lean(),
        Role.find()
            .select("name projectId isSystem isActive")
            .sort({ name: 1 })
            .lean(),
    ]);
    return projects
        .map((p) => ({
        ...p,
        roles: roles
            .filter((r) => String(r.projectId) === String(p._id))
            .map((r) => ({
            _id: r._id,
            name: r.name,
            isSystem: r.isSystem,
            isActive: r.isActive,
        })),
    }))
        .sort((a, b) => a.type === "platform"
        ? -1
        : b.type === "platform"
            ? 1
            : a.name.localeCompare(b.name));
}
/*  get role for the particular project*/
export async function getRolesByProject(projectId) {
    if (!Types.ObjectId.isValid(projectId)) {
        throw new Error("Invalid projectId");
    }
    const roles = await Role.find({ projectId })
        .select("name description moduleKeys isSystem isActive")
        .sort({ name: 1 })
        .lean();
    return roles;
}
export async function updateProject(projectId, data, actorId) {
    const query = Types.ObjectId.isValid(projectId)
        ? { _id: projectId }
        : { projectId: projectId };
    const project = await Project.findOne(query);
    if (!project)
        throw httpError(404, "PROJECT_NOT_FOUND", "Project not found");
    if (data.name !== undefined)
        project.name = toProperName(data.name);
    if (data.description !== undefined)
        project.description = data.description.trim();
    if (data.panelLinks !== undefined)
        project.panelLinks = data.panelLinks;
    await project.save();
    if (Array.isArray(data.vendorIds)) {
        const pidStr = String(project._id);
        const validVendorIds = data.vendorIds
            .filter((vid) => Types.ObjectId.isValid(vid))
            .map((vid) => new Types.ObjectId(vid));
        await Promise.all([
            Vendor.updateMany({ _id: { $nin: validVendorIds }, projectIds: pidStr }, { $pull: { projectIds: pidStr } }),
            validVendorIds.length
                ? Vendor.updateMany({ _id: { $in: validVendorIds } }, { $addToSet: { projectIds: pidStr } })
                : Promise.resolve(),
        ]);
    }
    await audit("project.updated", { actorId, projectId: project._id, after: { name: project.name, description: project.description, panelLinks: project.panelLinks } });
    return project;
}
export async function deleteProject(projectId, actorId) {
    const query = Types.ObjectId.isValid(projectId)
        ? { _id: projectId }
        : { projectId: projectId };
    const project = await Project.findOne(query);
    if (!project)
        throw httpError(404, "PROJECT_NOT_FOUND", "Project not found");
    if (project.type === "platform")
        throw httpError(403, "PLATFORM_LOCKED", "The platform project cannot be deleted");
    const pidStr = String(project._id);
    const [assignedUsersCount, assignedVendorsCount] = await Promise.all([
        User.countDocuments({
            $or: [
                { projectIds: pidStr },
                { "projectRoles.projectId": project._id },
            ],
        }),
        Vendor.countDocuments({ projectIds: pidStr }),
    ]);
    if (assignedUsersCount > 0 || assignedVendorsCount > 0) {
        const parts = [];
        if (assignedUsersCount > 0) parts.push(`${assignedUsersCount} user${assignedUsersCount === 1 ? "" : "s"}`);
        if (assignedVendorsCount > 0) parts.push(`${assignedVendorsCount} vendor${assignedVendorsCount === 1 ? "" : "s"}`);
        throw httpError(
            409,
            "PROJECT_IN_USE",
            `Cannot delete project "${project.name}" because it is assigned to ${parts.join(" and ")}. Please unassign them first.`
        );
    }
    await Project.deleteOne({ _id: project._id });
    await audit("project.deleted", {
        actorId,
        projectId: project._id,
        after: { name: project.name },
    });
    return { projectId: project.projectId, name: project.name };
}
export async function getMyProjects(userId, userRole) {
    if (userRole === "superadmin") {
        return Project.find({ type: "tenant" })
            .select("projectId name description createdAt updatedAt")
            .sort({ createdAt: -1 });
    }
    const user = await User.findById(userId).select("projectRoles");
    if (!user)
        throw httpError(404, "USER_NOT_FOUND", "User not found");
    const ids = user.projectRoles
        .filter((pr) => pr.isActive)
        .map((pr) => pr.projectId);
    if (ids.length === 0)
        return [];
    return Project.find({
        _id: { $in: ids },
        type: "tenant",
    }).select("projectId name description createdAt updatedAt");
}
