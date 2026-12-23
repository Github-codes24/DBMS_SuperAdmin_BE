import mongoose from "mongoose";
import { Module } from "../models/module.model.js";
import { Action } from "../models/action.model.js";
import { Permission } from "../models/permission.model.js";
import { Role } from "../models/role.model.js";
import { Project } from "../models/project.model.js";
import { httpError, isDuplicateKey } from "../utils/http-error.util.js";
import { audit } from "./audit.service.js";
async function assertProject(projectId) {
    const project = await Project.findById(projectId).lean();
    if (!project) {
        throw httpError(404, "PROJECT_NOT_FOUND", "Project not found");
    }
    return project;
}
/** Remove permission keys from every role in the project and bump versions (instant revocation). */
async function revokeKeys(projectId, keys) {
    if (keys.length === 0)
        return;
    await Role.updateMany({ projectId, permissions: { $in: keys } }, { $pull: { permissions: { $in: keys } }, $inc: { version: 1 } });
}
export async function listModules(projectId) {
    await assertProject(projectId);
    const [modules, perms] = await Promise.all([
        Module.find({ projectId }).sort({ sortOrder: 1 }).lean(),
        Permission.find({ projectId, isActive: true }).select("moduleKey actionKey").lean(),
    ]);
    return modules.map((m) => ({ ...m, allowedActions: perms.filter((p) => p.moduleKey === m.key).map((p) => p.actionKey) }));
}
// list modules by pannel 
export async function listModulesByPanel(projectId, panel) {
    await assertProject(projectId); // 404 if the project doesn't exist
    const filter = { projectId };
    if (panel)
        filter.panel = panel.trim().toLowerCase(); // panels are stored lowercased
    const modules = await Module.find(filter).sort({ sortOrder: 1 }).lean();
    // group: { admin: [...], manager: [...], user: [...] }
    const grouped = {};
    for (const m of modules)
        (grouped[m.panel] ??= []).push(m);
    return {
        panels: Object.entries(grouped).map(([name, mods]) => ({
            name,
            count: mods.length,
            modules: mods,
        })),
    };
}
/** One module or many: POST .../modules/bulk. Each module gets its Permission docs in one transaction. */
export async function createModules(projectId, items, actorId) {
    const project = await assertProject(projectId);
    if (new Set(items.map((i) => i.key)).size !== items.length) {
        throw httpError(400, "DUPLICATE_KEYS", "Duplicate module keys in request");
    }
    const catalog = await Action.find({ isActive: true }).sort({
        sortOrder: 1,
    });
    const byKey = new Map(catalog.map((a) => [a.key, a]));
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const base = await Module.countDocuments({ projectId }).session(session);
            for (const [i, m] of items.entries()) {
                const acts = (m.actions ?? catalog.map((a) => a.key)).map((k) => {
                    const a = byKey.get(k);
                    if (!a) {
                        throw httpError(400, "INVALID_ACTION", `Unknown action: ${k}`);
                    }
                    return a;
                });
                await Module.create([
                    {
                        projectId,
                        projectName: project.name,
                        panel: m.panel.trim().toLowerCase(),
                        key: m.key,
                        name: m.name.trim(),
                        description: m.description?.trim() ?? "",
                        sortOrder: base + i,
                    },
                ], { session });
                await Permission.insertMany(acts.map((a) => ({
                    projectId,
                    moduleKey: m.key,
                    actionKey: a.key,
                    key: `${m.key}:${a.key}`,
                    name: `${m.name.trim()}: ${a.label}`,
                })), { session });
            }
        });
    }
    catch (e) {
        if (isDuplicateKey(e)) {
            throw httpError(409, "MODULE_EXISTS", "A module with this key already exists in this project");
        }
        throw e;
    }
    finally {
        await session.endSession();
    }
    await audit("module.created", {
        actorId,
        projectId,
        after: items.map((i) => i.key),
    });
    return listModules(projectId);
}
export async function updateModule(projectId, moduleId, data, actorId) {
    const mod = await Module.findOne({ _id: moduleId, projectId });
    if (!mod)
        throw httpError(404, "MODULE_NOT_FOUND", "Module not found");
    if (data.name !== undefined)
        mod.name = data.name.trim(); // key is immutable on purpose
    if (data.description !== undefined)
        mod.description = data.description.trim();
    if (data.sortOrder !== undefined)
        mod.sortOrder = data.sortOrder;
    if (data.isActive !== undefined) {
        if (data.isActive === false && mod.isActive) {
            const perms = await Permission.find({ projectId, moduleKey: mod.key }).select("key").lean();
            await revokeKeys(projectId, perms.map((p) => p.key)); // disabling a module takes the access away
        }
        mod.isActive = data.isActive;
    }
    await mod.save();
    await audit("module.updated", { actorId, projectId, targetId: moduleId, after: data });
    return mod;
}
/** Choose which actions a module supports, e.g. Reports: view only. */
export async function setModuleActions(projectId, moduleId, actionKeys, actorId) {
    const mod = await Module.findOne({ _id: moduleId, projectId });
    if (!mod)
        throw httpError(404, "MODULE_NOT_FOUND", "Module not found");
    const catalog = await Action.find({ isActive: true, key: { $in: actionKeys } });
    if (catalog.length !== new Set(actionKeys).size)
        throw httpError(400, "INVALID_ACTION", "Unknown action in list");
    const existing = await Permission.find({ projectId, moduleKey: mod.key });
    const have = new Set(existing.map((p) => p.actionKey));
    const want = new Set(actionKeys);
    const toAdd = catalog.filter((a) => !have.has(a.key));
    const toRemove = existing.filter((p) => !want.has(p.actionKey));
    if (toAdd.length) {
        await Permission.insertMany(toAdd.map((a) => ({
            projectId, moduleKey: mod.key, actionKey: a.key, key: `${mod.key}:${a.key}`, name: `${mod.name}: ${a.label}`,
        })));
    }
    if (toRemove.length) {
        const keys = toRemove.map((p) => p.key);
        await Permission.deleteMany({ projectId, key: { $in: keys } });
        await revokeKeys(projectId, keys);
    }
    await audit("module.actions.updated", { actorId, projectId, targetId: moduleId, before: [...have], after: actionKeys });
    return listModules(projectId);
}
/* ------------------------------ actions ------------------------------ */
export async function listActions() {
    return Action.find().sort({ sortOrder: 1 }).lean();
}
/**
 * New action (e.g. export). By default it only enters the catalog; attach it to modules with setModuleActions.
 * applyToAllModules = true adds it to every module of every project.
 */
export async function createAction(input, actorId) {
    try {
        const action = await Action.create({ key: input.key, label: input.label.trim(), sortOrder: input.sortOrder ?? 0 });
        if (input.applyToAllModules) {
            const modules = await Module.find({ isActive: true }).lean();
            if (modules.length) {
                await Permission.bulkWrite(modules.map((m) => ({
                    updateOne: {
                        filter: { projectId: m.projectId, key: `${m.key}:${action.key}` },
                        update: { $setOnInsert: { moduleKey: m.key, actionKey: action.key, name: `${m.name}: ${action.label}`, isActive: true } },
                        upsert: true,
                    },
                })));
            }
        }
        await audit("action.created", { actorId, after: input });
        return action;
    }
    catch (e) {
        if (isDuplicateKey(e))
            throw httpError(409, "ACTION_EXISTS", "Action key already exists");
        throw e;
    }
}
export async function updateAction(key, data, actorId) {
    const action = await Action.findOneAndUpdate({ key }, { $set: data }, { new: true });
    if (!action)
        throw httpError(404, "ACTION_NOT_FOUND", "Action not found");
    await audit("action.updated", { actorId, after: data });
    return action;
}
