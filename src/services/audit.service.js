import { AuditLog } from "../models/audit-log.model.js";
import { formatClientIp, formatUserAgent, getRequestMeta } from "../middleware/request-context.middleware.js";

function toTitleCase(str) {
    return String(str || "")
        .replace(/[._-]+/g, " ")
        .trim()
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function resolveTargetLabel(log, lookups = {}) {
    const tid = log.targetId ? String(log.targetId) : null;
    if (tid) {
        if (lookups.usersById?.[tid]) {
            const u = lookups.usersById[tid];
            return u.name || u.email || tid;
        }
        if (lookups.platformRolesById?.[tid]) {
            const r = lookups.platformRolesById[tid];
            return r.displayName || r.name || tid;
        }
        if (lookups.rolesById?.[tid]) {
            const r = lookups.rolesById[tid];
            return r.name || tid;
        }
        if (lookups.projectsById?.[tid]) {
            const p = lookups.projectsById[tid];
            return p.name || tid;
        }
    }
    return (
        log.after?.displayName ||
        log.after?.name ||
        log.after?.email ||
        log.after?.key ||
        log.before?.displayName ||
        log.before?.name ||
        log.before?.email ||
        log.before?.key ||
        log.meta?.displayName ||
        log.meta?.name ||
        log.meta?.roleName ||
        log.meta?.projectName ||
        null
    );
}

function resolveActorLabel(log, lookups = {}) {
    const aid = log.actorId ? String(log.actorId) : null;
    if (aid && lookups.usersById?.[aid]) {
        const u = lookups.usersById[aid];
        return u.name || u.email || "User";
    }
    return null;
}

function resolveProjectLabel(log, lookups = {}) {
    const pid = log.projectId ? String(log.projectId) : null;
    if (pid && lookups.projectsById?.[pid]) {
        return lookups.projectsById[pid].name || pid;
    }
    return log.meta?.projectName || log.after?.projectName || null;
}

function summarizeChangedFields(before, after) {
    if (!before || !after || typeof before !== "object" || typeof after !== "object") return [];
    const ignored = new Set(["updatedAt", "createdAt", "_id", "__v", "passwordHash", "tokenVersion"]);
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    const changed = [];
    for (const k of keys) {
        if (ignored.has(k)) continue;
        if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) {
            changed.push(toTitleCase(k));
        }
    }
    return changed;
}

export function formatAuditEntry(log, lookups = {}) {
    const event = String(log?.event || "activity");
    const target = resolveTargetLabel(log, lookups);
    const actor = resolveActorLabel(log, lookups);
    const project = resolveProjectLabel(log, lookups);
    const quotedTarget = target ? `"${target}"` : "";
    const byActor = actor ? ` by ${actor}` : "";
    const inProject = project ? ` in project "${project}"` : "";

    switch (event) {
        case "user.login":
            return {
                title: "User Logged In",
                description: `${actor || target || "User"} logged into the platform${log.ip ? ` from ${formatClientIp(log.ip) || log.ip}` : ""}${log.device ? ` (${log.device})` : ""}.`,
            };
        case "user.logout":
            return {
                title: "User Logged Out",
                description: `${actor || target || "User"} logged out of the platform.`,
            };
        case "user.created":
            return {
                title: "User Account Created",
                description: `Created user account ${quotedTarget || "for a new user"}${log.after?.role ? ` with role "${log.after.role}"` : ""}${byActor}.`,
            };
        case "user.updated": {
            const changed = summarizeChangedFields(log.before, log.after);
            const detail = changed.length > 0 ? ` (Updated: ${changed.join(", ")})` : "";
            return {
                title: "User Profile Updated",
                description: `Updated user account ${quotedTarget}${detail}${byActor}.`,
            };
        }
        case "user.status_changed": {
            const nextActive = log.after?.isActive;
            const statusText = nextActive === true ? "Activated" : nextActive === false ? "Deactivated" : "Updated status for";
            return {
                title: nextActive === true ? "User Activated" : nextActive === false ? "User Deactivated" : "User Status Changed",
                description: `${statusText} user account ${quotedTarget}${byActor}.`,
            };
        }
        case "user.password_reset":
            return {
                title: "User Password Reset",
                description: `Reset password for user ${quotedTarget}${byActor}.`,
            };
        case "user.deleted":
            return {
                title: "User Account Deleted",
                description: `Deleted user account ${quotedTarget}${byActor}.`,
            };

        case "vendor.created":
            return {
                title: "Vendor Account Created",
                description: `Created vendor account ${quotedTarget || "for a new vendor"}${byActor}.`,
            };
        case "vendor.updated": {
            const changed = summarizeChangedFields(log.before, log.after);
            const detail = changed.length > 0 ? ` (Updated: ${changed.join(", ")})` : "";
            return {
                title: "Vendor Profile Updated",
                description: `Updated vendor account ${quotedTarget}${detail}${byActor}.`,
            };
        }
        case "vendor.status_changed": {
            const nextActive = log.after?.isActive;
            const statusText = nextActive === true ? "Activated" : nextActive === false ? "Deactivated" : "Updated status for";
            return {
                title: nextActive === true ? "Vendor Activated" : nextActive === false ? "Vendor Deactivated" : "Vendor Status Changed",
                description: `${statusText} vendor account ${quotedTarget}${byActor}.`,
            };
        }
        case "vendor.password_reset":
            return {
                title: "Vendor Password Reset",
                description: `Reset password for vendor ${quotedTarget}${byActor}.`,
            };
        case "vendor.deleted":
            return {
                title: "Vendor Account Deleted",
                description: `Deleted vendor account ${quotedTarget}${byActor}.`,
            };

        case "telecaller.created":
            return {
                title: "Telecaller Account Created",
                description: `Created telecaller account ${quotedTarget || "for a new telecaller"}${byActor}.`,
            };
        case "telecaller.updated": {
            const changed = summarizeChangedFields(log.before, log.after);
            const detail = changed.length > 0 ? ` (Updated: ${changed.join(", ")})` : "";
            return {
                title: "Telecaller Profile Updated",
                description: `Updated telecaller account ${quotedTarget}${detail}${byActor}.`,
            };
        }
        case "telecaller.status_changed":
            return {
                title: "Telecaller Status Changed",
                description: `Updated status of telecaller ${quotedTarget}${log.after?.status ? ` to ${log.after.status}` : ""}${byActor}.`,
            };
        case "telecaller.password_reset":
            return {
                title: "Telecaller Password Reset",
                description: `Reset password for telecaller ${quotedTarget}${byActor}.`,
            };
        case "telecaller.deleted":
            return {
                title: "Telecaller Account Deleted",
                description: `Deleted telecaller account ${quotedTarget}${byActor}.`,
            };

        case "platform_role.created":
            return {
                title: "Platform Role Created",
                description: `Created role ${quotedTarget}${byActor}.`,
            };
        case "platform_role.updated": {
            const changed = summarizeChangedFields(log.before, log.after);
            const detail = changed.length > 0 ? ` (Updated: ${changed.join(", ")})` : "";
            return {
                title: "Platform Role Updated",
                description: `Updated role ${quotedTarget}${detail}${byActor}.`,
            };
        }
        case "platform_role.status_changed": {
            const nextActive = log.after?.isActive;
            const statusText = nextActive === true ? "Activated" : nextActive === false ? "Deactivated" : "Changed status of";
            return {
                title: nextActive === true ? "Platform Role Activated" : nextActive === false ? "Platform Role Deactivated" : "Platform Role Status Changed",
                description: `${statusText} role ${quotedTarget}${byActor}.`,
            };
        }
        case "platform_role.deleted":
            return {
                title: "Platform Role Deleted",
                description: `Deleted role ${quotedTarget}${byActor}.`,
            };

        case "project.created":
            return {
                title: "Project Created",
                description: `Created project ${quotedTarget || `"${project || "New Project"}"`}${byActor}.`,
            };
        case "project.updated": {
            const changed = summarizeChangedFields(log.before, log.after);
            const detail = changed.length > 0 ? ` (Updated: ${changed.join(", ")})` : "";
            return {
                title: "Project Updated",
                description: `Updated project ${quotedTarget || `"${project || ""}"`}${detail}${byActor}.`,
            };
        }
        case "project.status_changed": {
            const nextActive = log.after?.isActive ?? log.after?.status;
            return {
                title: "Project Status Changed",
                description: `Changed status of project ${quotedTarget || `"${project || ""}"`}${nextActive !== undefined ? ` to ${nextActive === true ? "Active" : nextActive === false ? "Inactive" : nextActive}` : ""}${byActor}.`,
            };
        }
        case "project.deleted":
            return {
                title: "Project Deleted",
                description: `Deleted project ${quotedTarget || `"${project || ""}"`}${byActor}.`,
            };

        case "role.created":
            return {
                title: "Project Role Created",
                description: `Created role ${quotedTarget}${inProject}${byActor}.`,
            };
        case "role.updated":
        case "role.permissions.updated":
            return {
                title: "Role Permissions Updated",
                description: `Updated permissions for role ${quotedTarget}${inProject}${byActor}.`,
            };
        case "role.deleted":
            return {
                title: "Project Role Deleted",
                description: `Deleted role ${quotedTarget}${inProject}${byActor}.`,
            };

        case "module.created":
            return {
                title: "Module Created",
                description: `Created module ${quotedTarget}${inProject}${byActor}.`,
            };
        case "module.updated":
            return {
                title: "Module Updated",
                description: `Updated module ${quotedTarget}${inProject}${byActor}.`,
            };
        case "module.deleted":
            return {
                title: "Module Deleted",
                description: `Deleted module ${quotedTarget}${inProject}${byActor}.`,
            };

        case "settings.updated":
        case "setting.updated":
            return {
                title: "Platform Settings Updated",
                description: `Updated platform settings${byActor}.`,
            };

        case "report.generated":
            return {
                title: "Report Generated",
                description: `Generated ${log.after?.type || "users"} report${inProject}${byActor}.`,
            };
        case "report.exported":
            return {
                title: "Report Exported (CSV)",
                description: `Exported ${log.after?.type || "users"} report to CSV${inProject}${byActor}.`,
            };
        case "report.roles_viewed":
            return {
                title: "Role-Wise Report Viewed",
                description: `Viewed role-wise user distribution report${inProject}${byActor}.`,
            };

        case "access.denied":
            return {
                title: "Access Denied",
                description: `Unauthorized access attempt${target ? ` on ${target}` : ""}${inProject}${byActor}.`,
            };

        default: {
            const title = toTitleCase(event);
            const parts = [title];
            if (quotedTarget) parts.push(`on ${quotedTarget}`);
            if (inProject) parts.push(inProject.trim());
            if (byActor) parts.push(byActor.trim());
            return {
                title,
                description: `${parts.join(" ")}.`,
            };
        }
    }
}

export async function audit(event, d = {}) {
    try {
        const reqMeta = getRequestMeta();
        const ip = formatClientIp(d.ip) || reqMeta.ip || null;
        const device = d.device ? (formatUserAgent(d.device) || d.device) : (reqMeta.device || null);
        const formatted = formatAuditEntry({ event, ...d, ip, device }, {});
        const description = d.description || formatted.description;
        await AuditLog.create({
            event,
            ...d,
            ip,
            device,
            description,
        });
    }
    catch (e) {
        console.error("audit failed", e); // a logging failure must never break the request
    }
}
