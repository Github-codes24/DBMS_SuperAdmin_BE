// import { User } from "../models/user.model.js";
// import { hashPassword } from "../utils/password.util.js";
// import type {
//   CreateUserInput,
//   ListUsersQuery,
//   UpdateUserInput,
// } from "../validators/user.validator.js";
// export class UserServiceError extends Error {
//   constructor(
//     message: string,
//     public readonly statusCode: number,
//     public readonly code: string,
//   ) {
//     super(message);
//     this.name = "UserServiceError";
//   }
// }
// export interface CurrentAuth {
//   userId?: string;
//   role?: string;
//   projectIds?: string[];
// }
// export interface UserResponse {
//   id: string;
//   name: string;
//   email: string;
//   role: string;
//   projectIds: string[];
//   isActive: boolean;
//   lastLoginAt: Date | null;
//   createdAt: Date;
//   updatedAt: Date;
// }
// export interface ListUsersResult {
//   users: UserResponse[];
//   pagination: {
//     total: number;
//     page: number;
//     limit: number;
//     totalPages: number;
//     hasNextPage: boolean;
//     hasPrevPage: boolean;
//   };
// }
// function formatUser(doc: any): UserResponse {
//   return {
//     id: doc._id.toString(),
//     name: doc.name,
//     email: doc.email,
//     role: doc.role,
//     projectIds: doc.projectIds ?? [],
//     isActive: doc.isActive ?? true,
//     lastLoginAt: doc.lastLoginAt ?? null,
//     createdAt: doc.createdAt,
//     updatedAt: doc.updatedAt,
//   };
// }
// export async function listUsers(
//   query: ListUsersQuery,
//   _currentAuth: CurrentAuth,
// ): Promise<ListUsersResult> {
//   const filter: Record<string, unknown> = {};
//   if (query.role) {
//     filter.role = query.role;
//   }
//   if (query.isActive !== undefined) {
//     filter.isActive = query.isActive;
//   }
//   if (query.projectId) {
//     filter.projectIds = query.projectId;
//   }
//   if (query.search) {
//     const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
//     filter.$or = [
//       { name: { $regex: escaped, $options: "i" } },
//       { email: { $regex: escaped, $options: "i" } },
//     ];
//   }
//   const page = query.page || 1;
//   const limit = query.limit || 10;
//   const skip = (page - 1) * limit;
//   const sortBy = query.sortBy || "createdAt";
//   const sortOrder = query.sortOrder === "asc" ? 1 : -1;
//   const [total, docs] = await Promise.all([
//     User.countDocuments(filter),
//     User.find(filter)
//       .sort({ [sortBy]: sortOrder })
//       .skip(skip)
//       .limit(limit)
//       .lean(),
//   ]);
//   return {
//     users: docs.map(formatUser),
//     pagination: {
//       total,
//       page,
//       limit,
//       totalPages: Math.ceil(total / limit) || 1,
//       hasNextPage: page * limit < total,
//       hasPrevPage: page > 1,
//     },
//   };
// }
// export async function getUserById(id: string): Promise<UserResponse> {
//   const user = await User.findById(id).lean();
//   if (!user) {
//     throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
//   }
//   return formatUser(user);
// }
// export async function createUser(
//   input: CreateUserInput,
//   currentAuth: CurrentAuth,
// ): Promise<UserResponse> {
//   if (input.role === "superadmin" && currentAuth.role !== "superadmin") {
//     throw new UserServiceError(
//       "Only Super Admins can create another Super Admin",
//       403,
//       "FORBIDDEN",
//     );
//   }
//   const existing = await User.findOne({ email: input.email });
//   if (existing) {
//     throw new UserServiceError(
//       "A user with this email already exists",
//       409,
//       "USER_ALREADY_EXISTS",
//     );
//   }
//   const passwordHash = await hashPassword(input.password);
//   const newUser = await User.create({
//     name: input.name,
//     email: input.email,
//     passwordHash,
//     role: input.role,
//     projectIds: input.projectIds,
//     isActive: input.isActive,
//   });
//   return formatUser(newUser);
// }
// export async function updateUser(
//   id: string,
//   input: UpdateUserInput,
//   currentAuth: CurrentAuth,
// ): Promise<UserResponse> {
//   const user = await User.findById(id);
//   if (!user) {
//     throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
//   }
//   if (user.role === "superadmin" && currentAuth.role !== "superadmin") {
//     throw new UserServiceError(
//       "Only Super Admins can modify a Super Admin account",
//       403,
//       "FORBIDDEN",
//     );
//   }
//   if (input.role === "superadmin" && currentAuth.role !== "superadmin") {
//     throw new UserServiceError(
//       "Only Super Admins can assign the Super Admin role",
//       403,
//       "FORBIDDEN",
//     );
//   }
//   if (input.role && input.role !== "superadmin" && user.role === "superadmin") {
//     const superAdminCount = await User.countDocuments({ role: "superadmin" });
//     if (superAdminCount <= 1) {
//       throw new UserServiceError(
//         "Cannot demote the only Super Admin account",
//         400,
//         "CANNOT_DEMOTE_LAST_SUPERADMIN",
//       );
//     }
//   }
//   if (input.email && input.email !== user.email) {
//     const existing = await User.findOne({
//       email: input.email,
//       _id: { $ne: id },
//     });
//     if (existing) {
//       throw new UserServiceError(
//         "A user with this email already exists",
//         409,
//         "USER_ALREADY_EXISTS",
//       );
//     }
//     user.email = input.email;
//   }
//   if (input.name !== undefined) {
//     user.name = input.name;
//   }
//   if (input.role !== undefined) {
//     user.role = input.role;
//   }
//   if (input.projectIds !== undefined) {
//     user.projectIds = input.projectIds;
//   }
//   if (input.isActive !== undefined) {
//     user.isActive = input.isActive;
//   }
//   await user.save();
//   return formatUser(user);
// }
// export async function updateUserStatus(
//   id: string,
//   isActive: boolean,
//   currentAuth: CurrentAuth,
// ): Promise<UserResponse> {
//   const user = await User.findById(id);
//   if (!user) {
//     throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
//   }
//   if (user._id.toString() === currentAuth.userId && !isActive) {
//     throw new UserServiceError(
//       "You cannot deactivate your own account",
//       400,
//       "CANNOT_DEACTIVATE_SELF",
//     );
//   }
//   if (user.role === "superadmin") {
//     if (currentAuth.role !== "superadmin") {
//       throw new UserServiceError(
//         "Only Super Admins can change a Super Admin status",
//         403,
//         "FORBIDDEN",
//       );
//     }
//     if (!isActive) {
//       const activeSuperAdminCount = await User.countDocuments({
//         role: "superadmin",
//         isActive: true,
//       });
//       if (activeSuperAdminCount <= 1) {
//         throw new UserServiceError(
//           "Cannot deactivate the only active Super Admin account",
//           400,
//           "CANNOT_DEACTIVATE_LAST_SUPERADMIN",
//         );
//       }
//     }
//   }
//   user.isActive = isActive;
//   await user.save();
//   return formatUser(user);
// }
// export async function resetUserPassword(
//   id: string,
//   newPassword: string,
//   currentAuth: CurrentAuth,
// ): Promise<UserResponse> {
//   const user = await User.findById(id);
//   if (!user) {
//     throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
//   }
//   if (user.role === "superadmin" && currentAuth.role !== "superadmin") {
//     throw new UserServiceError(
//       "Only Super Admins can reset a Super Admin password",
//       403,
//       "FORBIDDEN",
//     );
//   }
//   user.passwordHash = await hashPassword(newPassword);
//   await user.save();
//   return formatUser(user);
// }
// export async function deleteUser(
//   id: string,
//   currentAuth: CurrentAuth,
// ): Promise<{ id: string; deleted: boolean }> {
//   const user = await User.findById(id);
//   if (!user) {
//     throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
//   }
//   if (user._id.toString() === currentAuth.userId) {
//     throw new UserServiceError(
//       "You cannot delete your own account",
//       400,
//       "CANNOT_DELETE_SELF",
//     );
//   }
//   if (user.role === "superadmin") {
//     if (currentAuth.role !== "superadmin") {
//       throw new UserServiceError(
//         "Only Super Admins can delete a Super Admin account",
//         403,
//         "FORBIDDEN",
//       );
//     }
//     const superAdminCount = await User.countDocuments({ role: "superadmin" });
//     if (superAdminCount <= 1) {
//       throw new UserServiceError(
//         "Cannot delete the only Super Admin account",
//         400,
//         "CANNOT_DELETE_LAST_SUPERADMIN",
//       );
//     }
//   }
//   await User.findByIdAndDelete(id);
//   return {
//     id: user._id.toString(),
//     deleted: true,
//   };
// }
import { Types } from "mongoose";
import { User, RefreshSession } from "../models/user.model.js";
import { AuditLog } from "../models/audit-log.model.js";
import { audit, formatAuditEntry } from "./audit.service.js";
import { Role } from "../models/role.model.js";
import { PlatformRole } from "../models/platform-role.model.js";
import { Project } from "../models/project.model.js";
import { hashPassword } from "../utils/password.util.js";
import { getNextPrefixedId } from "../utils/id-generator.util.js";
import { normalizeRoleName } from "../constants/platform-modules.constant.js";
import { resolvePermissionsForUser } from "./platform-role.service.js";
import { emitUserRoleUpdated, emitUserDeactivated, emitUserForceLogout, syncSocketUserRooms } from "../socket/socket.js";
export class UserServiceError extends Error {
    statusCode;
    code;
    constructor(message, statusCode, code) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.name = "UserServiceError";
    }
}
function formatUser(doc) {
    const projectRoles = (doc.projectRoles ?? []).map((pr) => ({
        projectId: String(pr.projectId),
        roleId: String(pr.roleId),
        isActive: pr.isActive ?? true,
    }));
    const derivedProjectIds = projectRoles.filter((p) => p.isActive).map((p) => p.projectId);
    const explicitProjectIds = Array.isArray(doc.projectIds) ? doc.projectIds.map(String) : [];
    const projectIds = Array.from(new Set([...derivedProjectIds, ...explicitProjectIds]));
    return {
        id: doc._id.toString(),
        userId: doc.userId ?? doc._id.toString(),
        name: doc.name,
        email: doc.email,
        phoneNumber: doc.phoneNumber ?? null,
        role: doc.role,
        platformRoleId: doc.platformRoleId ? String(doc.platformRoleId) : null,
        projectRoles,
        projectIds,
        isActive: doc.isActive ?? true,
        createdById: doc.createdBy ? String(doc.createdBy) : null,
        lastLoginAt: doc.lastLoginAt ?? null,
        lastLoginIp: doc.lastLoginIp ?? null,
        lastLoginDevice: doc.lastLoginDevice ?? null,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
}
/* ------------------------------ helpers ------------------------------ */
/** Verifies every role really belongs to its project, then builds the embedded entries. */
async function buildProjectRoles(entries, currentAuth) {
    if (new Set(entries.map((e) => e.projectId)).size !== entries.length) {
        throw new UserServiceError("A user can hold only one role per project", 400, "DUPLICATE_PROJECT");
    }
    const roles = await Role.find({
        _id: { $in: entries.map((e) => e.roleId) },
        isActive: true,
        isSystem: false,
    })
        .select("projectId")
        .lean();
    const projectOfRole = new Map(roles.map((r) => [String(r._id), String(r.projectId)]));
    for (const e of entries) {
        if (projectOfRole.get(e.roleId) !== e.projectId) {
            throw new UserServiceError("Role does not belong to the selected project", 400, "ROLE_PROJECT_MISMATCH");
        }
    }
    return entries.map((e) => ({
        projectId: new Types.ObjectId(e.projectId),
        roleId: new Types.ObjectId(e.roleId),
        isActive: true,
        ...(currentAuth.userId ? { assignedBy: new Types.ObjectId(currentAuth.userId) } : {}),
    }));
}
export function isSuperAdminRole(r) {
    if (!r)
        return false;
    const cleaned = r.trim().toLowerCase().replace(/[\s-_]/g, "");
    return cleaned === "superadmin";
}
/**
 * Validates that the requested role name exists in the Role collection (roles.ts schema).
 * Case-insensitive match against Role.name.
 * Returns canonical role name (or "superadmin" for platform super admin).
 */
export async function assertRoleExistsInRolesSchema(roleName, options = {}) {
    const trimmed = String(roleName || "").trim();
    if (!trimmed) {
        throw new UserServiceError("Role is required and cannot be empty", 400, "INVALID_ROLE");
    }
    const norm = normalizeRoleName(trimmed);
    const platformRole = Types.ObjectId.isValid(trimmed)
        ? await PlatformRole.findById(trimmed).lean()
        : await PlatformRole.findOne({ name: norm }).lean();

    if (platformRole) {
        if (platformRole.isActive === false && !options.allowInactiveIfUnchanged) {
            throw new UserServiceError(`Role '${platformRole.name}' is inactive and cannot be assigned`, 400, "INACTIVE_ROLE");
        }
        return {
            roleName: platformRole.name,
            platformRoleId: platformRole._id,
        };
    }

    const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const roleDoc = await Role.findOne({
        name: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, "i") },
    }).lean();
    if (roleDoc) {
        if (roleDoc.isActive === false && !options.allowInactiveIfUnchanged) {
            throw new UserServiceError(`Role '${roleDoc.name}' is inactive and cannot be assigned`, 400, "INACTIVE_ROLE");
        }
        const cleaned = roleDoc.name.trim().toLowerCase().replace(/[\s-_]/g, "");
        if (cleaned === "superadmin") {
            return { roleName: "super_admin", platformRoleId: null };
        }
        return { roleName: roleDoc.name, platformRoleId: null };
    }
    // Fallback for default built-in roles if roles collection has not been seeded yet
    const cleaned = trimmed.toLowerCase().replace(/[\s-_]/g, "");
    if (["superadmin", "admin", "manager", "user"].includes(cleaned)) {
        return { roleName: cleaned === "superadmin" ? "superadmin" : cleaned, platformRoleId: null };
    }
    throw new UserServiceError(`Role '${trimmed}' does not exist in the roles schema`, 400, "INVALID_ROLE");
}
/** Same rules for updateUser and updateUserStatus. */
async function assertCanDeactivate(user, currentAuth) {
    if (user._id.toString() === currentAuth.userId) {
        throw new UserServiceError("You cannot deactivate your own account", 400, "CANNOT_DEACTIVATE_SELF");
    }
    if (isSuperAdminRole(user.role)) {
        if (!isSuperAdminRole(currentAuth.role)) {
            throw new UserServiceError("Only Super Admins can change a Super Admin status", 403, "FORBIDDEN");
        }
        const activeSuperAdminCount = await User.countDocuments({
            role: { $in: ["superadmin", "SuperAdmin", "Super Admin"] },
            isActive: true,
        });
        if (activeSuperAdminCount <= 1) {
            throw new UserServiceError("Cannot deactivate the only active Super Admin account", 400, "CANNOT_DEACTIVATE_LAST_SUPERADMIN");
        }
    }
}
/** Kills access immediately: old access tokens fail the tokenVersion check, refresh tokens are revoked. */
async function revokeSessions(userId) {
    await RefreshSession.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
/* ------------------------------ queries ------------------------------ */
function formatRoleFallback(roleName) {
    const raw = String(roleName || "").trim();
    if (!raw) return "User";
    const cleaned = raw.toLowerCase().replace(/[\s_-]+/g, "");
    if (cleaned === "superadmin") return "Super Admin";
    return raw
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

async function enrichUsers(formattedList) {
    if (!formattedList.length) return formattedList;
    const roleIds = Array.from(new Set(formattedList.flatMap((u) => (u.projectRoles ?? []).map((pr) => pr.roleId)).filter(Boolean)));
    const projectIds = Array.from(new Set(formattedList.flatMap((u) => u.projectIds ?? []).filter(Boolean)));
    const creatorIds = Array.from(new Set(formattedList.map((u) => u.createdById).filter(Boolean)));

    const validRoleIds = roleIds.filter((id) => Types.ObjectId.isValid(id));
    const validProjectIds = projectIds.filter((id) => Types.ObjectId.isValid(id));
    const validCreatorIds = creatorIds.filter((id) => Types.ObjectId.isValid(id));
    const platformRoleIds = Array.from(new Set(formattedList.map((u) => u.platformRoleId).filter((id) => id && Types.ObjectId.isValid(id))));
    const allPlatformRoleNames = Array.from(new Set(formattedList.map((u) => normalizeRoleName(u.role)).filter(Boolean)));

    const [roles, projects, creators, platformRoles] = await Promise.all([
        validRoleIds.length ? Role.find({ _id: { $in: validRoleIds } }).select("name").lean() : [],
        validProjectIds.length ? Project.find({ _id: { $in: validProjectIds } }).select("name").lean() : [],
        validCreatorIds.length ? User.find({ _id: { $in: validCreatorIds } }).select("name email").lean() : [],
        platformRoleIds.length || allPlatformRoleNames.length
            ? PlatformRole.find({
                $or: [
                    ...(platformRoleIds.length ? [{ _id: { $in: platformRoleIds } }] : []),
                    ...(allPlatformRoleNames.length ? [{ name: { $in: allPlatformRoleNames } }] : []),
                ],
            }).select("name displayName").lean()
            : [],
    ]);

    const roleMap = new Map(roles.map((r) => [String(r._id), r.name]));
    const projectMap = new Map(projects.map((p) => [String(p._id), p.name]));
    const creatorMap = new Map(creators.map((c) => [String(c._id), c.name || c.email || "Admin"]));
    const platformRoleById = new Map(platformRoles.map((pr) => [String(pr._id), pr]));
    const platformRoleByName = new Map(platformRoles.map((pr) => [pr.name, pr]));

    return formattedList.map((u) => {
        const enrichedRoles = (u.projectRoles ?? []).map((pr) => ({
            ...pr,
            projectName: projectMap.get(pr.projectId) ?? null,
            roleName: roleMap.get(pr.roleId) ?? null,
        }));
        const assignedProjects = (u.projectIds ?? []).map((pid) => ({
            id: pid,
            name: projectMap.get(pid) ?? pid,
        }));
        const createdBy = u.createdById
            ? { id: u.createdById, name: creatorMap.get(u.createdById) ?? "Admin" }
            : null;
        const matchedPlatformRole =
            (u.platformRoleId && platformRoleById.get(u.platformRoleId)) ||
            platformRoleByName.get(normalizeRoleName(u.role)) ||
            null;
        const platformRoleId = u.platformRoleId || (matchedPlatformRole ? String(matchedPlatformRole._id) : null);
        const roleDisplayName = matchedPlatformRole?.displayName || formatRoleFallback(u.role);
        return {
            ...u,
            platformRoleId,
            roleDisplayName,
            projectRoles: enrichedRoles,
            assignedProjects,
            createdBy,
        };
    });
}

async function enrichUser(formatted) {
    const [enriched] = await enrichUsers([formatted]);
    return enriched;
}

export async function listUsers(query, _currentAuth) {
    const filter = {};
    // if (query.role) {
    //   const escapedRole = query.role.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    //   filter.role = { $regex: new RegExp(`^${escapedRole}$`, "i") };
    // }
    // if (query.role) {
    //   const roleValue = query.role.trim();
    //   if (/^[0-9a-fA-F]{24}$/.test(roleValue)) {
    //     // Role document ID: users holding that role in any project
    //     filter["projectRoles.roleId"] = new Types.ObjectId(roleValue);
    //   } else {
    //     // legacy values: superadmin / admin / manager / user
    //     const escapedRole = roleValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    //     filter.role = { $regex: new RegExp(`^${escapedRole}$`, "i") };
    //   }
    // }
    // if (query.role) {
    //   const roleValue = query.role.trim();
    //   console.log("ROLE FILTER RECEIVED:", roleValue);
    //   console.log("IS OBJECT ID:", Types.ObjectId.isValid(roleValue));
    //   if (Types.ObjectId.isValid(roleValue)) {
    //     const role = await Role.findById(roleValue)
    //       .select("name isSystem")
    //       .lean();
    //     if (role?.isSystem) {
    //       // System roles are stored in the user's legacy `role` field.
    //       const escapedRole = role.name
    //         .trim()
    //         .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    //       filter.role = {
    //         $regex: new RegExp(`^${escapedRole}$`, "i"),
    //       };
    //     } else {
    //       // Project-scoped roles are stored in projectRoles.roleId.
    //       filter["projectRoles.roleId"] = new Types.ObjectId(roleValue);
    //     }
    //   } else {
    //     // Legacy role values: superadmin / admin / manager / user
    //     const escapedRole = roleValue.replace(
    //       /[.*+?^${}()|[\]\\]/g,
    //       "\\$&",
    //     );
    //     filter.role = {
    //       $regex: new RegExp(`^${escapedRole}$`, "i"),
    //     };
    //   }
    // }
    const andConditions = [];
    if (query.role) {
        const roleValue = query.role.trim();
        if (Types.ObjectId.isValid(roleValue)) {
            const [platformRole, role] = await Promise.all([
                PlatformRole.findById(roleValue).select("name").lean(),
                Role.findById(roleValue).select("name isSystem").lean(),
            ]);
            if (platformRole) {
                if (isSuperAdminRole(platformRole.name)) {
                    filter.role = { $regex: /^super[\s_-]*admin$/i };
                }
                else {
                    andConditions.push({
                        $or: [
                            { platformRoleId: platformRole._id },
                            { role: { $regex: new RegExp(`^${platformRole.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") } },
                        ],
                    });
                }
            }
            else if (!role) {
                filter._id = { $exists: false };
            }
            else if (role.isSystem) {
                const legacyRole = role.name.trim().toLowerCase();
                filter.role = legacyRole;
            }
            else {
                filter["projectRoles.roleId"] = new Types.ObjectId(roleValue);
            }
        }
        else if (isSuperAdminRole(roleValue)) {
            filter.role = { $regex: /^super[\s_-]*admin$/i };
        }
        else {
            const norm = normalizeRoleName(roleValue);
            const escapedRaw = roleValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const escapedNorm = norm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const platformRole = await PlatformRole.findOne({ name: norm }).select("_id").lean();
            const roleOr = [
                { role: { $regex: new RegExp(`^${escapedRaw}$`, "i") } },
            ];
            if (escapedNorm && escapedNorm !== escapedRaw) {
                roleOr.push({ role: { $regex: new RegExp(`^${escapedNorm}$`, "i") } });
            }
            if (platformRole) {
                roleOr.push({ platformRoleId: platformRole._id });
            }
            andConditions.push({ $or: roleOr });
        }
    }
    if (query.isActive !== undefined) {
        filter.isActive = query.isActive;
    }
    if (query.projectId) {
        if (Types.ObjectId.isValid(query.projectId)) {
            andConditions.push({
                $or: [
                    { "projectRoles.projectId": new Types.ObjectId(query.projectId) },
                    { projectIds: query.projectId },
                ],
            });
        }
        else {
            filter.projectIds = query.projectId;
        }
    }
    if (query.search) {
        const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        andConditions.push({
            $or: [
                { userId: { $regex: escaped, $options: "i" } },
                { name: { $regex: escaped, $options: "i" } },
                { email: { $regex: escaped, $options: "i" } },
                { phoneNumber: { $regex: escaped, $options: "i" } },
            ],
        });
    }
    if (andConditions.length > 0) {
        filter.$and = andConditions;
    }
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder === "asc" ? 1 : -1;
    const [total, docs] = await Promise.all([
        User.countDocuments(filter),
        User.find(filter)
            .sort({ [sortBy]: sortOrder })
            .skip(skip)
            .limit(limit)
            .lean(),
    ]);
    //   return {
    //     users: docs.map(formatUser),
    //     pagination: {
    //       total,
    //       page,
    //       limit,
    //       totalPages: Math.ceil(total / limit) || 1,
    //       hasNextPage: page * limit < total,
    //       hasPrevPage: page > 1,
    //     },
    //   };
    // }
    const formatted = await enrichUsers(docs.map(formatUser));
    return {
        users: formatted,
        pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
            hasNextPage: page * limit < total,
            hasPrevPage: page > 1,
        },
    };
}
export async function getUserById(id) {
    const user = await User.findById(id).lean();
    if (!user) {
        throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
    }
    const beforeSnapshot = {
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber ?? null,
        role: user.role,
        isActive: user.isActive,
    };
    return enrichUser(formatUser(user));
}
export async function getUserAuditLogs(id, page = 1, limit = 25) {
    if (!Types.ObjectId.isValid(id)) {
        throw new UserServiceError("Invalid user ID", 400, "INVALID_ID");
    }
    const oid = new Types.ObjectId(id);
    const skip = (page - 1) * limit;
    const filter = { $or: [{ actorId: oid }, { targetId: oid }] };
    const [total, logs] = await Promise.all([
        AuditLog.countDocuments(filter),
        AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    const userIds = new Set();
    const otherTargetIds = new Set();
    const projectIds = new Set();
    for (const l of logs) {
        if (l.actorId) userIds.add(String(l.actorId));
        if (l.targetId) {
            userIds.add(String(l.targetId));
            otherTargetIds.add(String(l.targetId));
        }
        if (l.projectId) projectIds.add(String(l.projectId));
    }
    const [users, platformRoles, roles, projects] = await Promise.all([
        userIds.size > 0
            ? User.find({ _id: { $in: [...userIds] } }).select("name email").lean()
            : [],
        otherTargetIds.size > 0
            ? PlatformRole.find({ _id: { $in: [...otherTargetIds] } }).select("name displayName").lean()
            : [],
        otherTargetIds.size > 0
            ? Role.find({ _id: { $in: [...otherTargetIds] } }).select("name").lean()
            : [],
        projectIds.size > 0 || otherTargetIds.size > 0
            ? Project.find({ _id: { $in: [...new Set([...projectIds, ...otherTargetIds])] } }).select("name").lean()
            : [],
    ]);
    const lookups = {
        usersById: Object.fromEntries(users.map((u) => [String(u._id), u])),
        platformRolesById: Object.fromEntries(platformRoles.map((r) => [String(r._id), r])),
        rolesById: Object.fromEntries(roles.map((r) => [String(r._id), r])),
        projectsById: Object.fromEntries(projects.map((p) => [String(p._id), p])),
    };
    return {
        logs: logs.map((l) => {
            const formatted = formatAuditEntry(l, lookups);
            return {
                id: String(l._id),
                event: l.event,
                action: formatted.title,
                description: formatted.description || l.description || formatted.title,
                before: l.before ?? null,
                after: l.after ?? null,
                ipAddress: l.ip ?? null,
                device: l.device ?? null,
                createdAt: l.createdAt,
            };
        }),
        pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
        },
    };
}
/* ------------------------------ commands ------------------------------ */
async function assertUniqueUserContact({ email, phoneNumber, excludeUserId }) {
    if (email) {
        const userFilter = excludeUserId ? { email, _id: { $ne: excludeUserId } } : { email };
        const existingUser = await User.findOne(userFilter).select("_id").lean();
        if (existingUser) {
            throw new UserServiceError("A user with this email already exists", 409, "USER_ALREADY_EXISTS");
        }
    }
    const trimmedPhone = typeof phoneNumber === "string" ? phoneNumber.trim() : "";
    if (trimmedPhone) {
        const digits = trimmedPhone.replace(/\D/g, "");
        const phonePattern = digits.length >= 10
            ? new RegExp(`^\\+?\\s*${digits.split("").join("[\\s()-]*")}$`)
            : new RegExp(`^${trimmedPhone.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
        const phoneUserFilter = excludeUserId
            ? { phoneNumber: phonePattern, _id: { $ne: excludeUserId } }
            : { phoneNumber: phonePattern };
        const existingPhoneUser = await User.findOne(phoneUserFilter).select("_id").lean();
        if (existingPhoneUser) {
            throw new UserServiceError("A user with this phone number already exists", 409, "PHONE_ALREADY_EXISTS");
        }
    }
}

function toProperName(val) {
    return String(val || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

export async function createUser(input, currentAuth) {
    const rawRole = input.role ?? "user";
    const resolved = await assertRoleExistsInRolesSchema(rawRole);
    const role = resolved.roleName;
    if (isSuperAdminRole(role) && !isSuperAdminRole(currentAuth.role)) {
        throw new UserServiceError("Only Super Admins can create another Super Admin", 403, "FORBIDDEN");
    }
    if (isSuperAdminRole(role) && input.projectRoles?.length) {
        throw new UserServiceError("A Super Admin does not hold project roles", 400, "NOT_ALLOWED");
    }
    await assertUniqueUserContact({ email: input.email, phoneNumber: input.phoneNumber });
    const passwordHash = await hashPassword(input.password);
    const userId = await getNextPrefixedId("user", "USR", User, "userId");
    const newUser = await User.create({
        userId,
        name: toProperName(input.name),
        email: input.email,
        passwordHash,
        phoneNumber: input.phoneNumber ?? null,
        role,
        platformRoleId: resolved.platformRoleId ?? null,
        projectIds: input.projectIds ?? [],
        projectRoles: await buildProjectRoles(input.projectRoles ?? [], currentAuth),
        isActive: input.isActive,
        createdBy: currentAuth?.userId || null,
    });
    if (currentAuth?.userId) {
        await audit("user.created", {
            actorId: currentAuth.userId,
            targetId: newUser._id,
            after: { name: newUser.name, email: newUser.email, role: newUser.role, isActive: newUser.isActive },
        });
    }
    return enrichUser(formatUser(newUser.toObject()));
}
export async function updateUser(id, input, currentAuth) {
    const user = await User.findById(id);
    if (!user) {
        throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
    }
    const beforeSnapshot = {
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber ?? null,
        role: user.role,
        isActive: user.isActive,
    };
    if (isSuperAdminRole(user.role) && !isSuperAdminRole(currentAuth.role)) {
        throw new UserServiceError("Only Super Admins can modify a Super Admin account", 403, "FORBIDDEN");
    }
    let validatedRole;
    let validatedPlatformRoleId = user.platformRoleId ?? null;
    if (input.role !== undefined) {
        const isSameRole = normalizeRoleName(input.role) === normalizeRoleName(user.role) ||
            (user.platformRoleId && String(user.platformRoleId) === String(input.role).trim());
        const resolved = await assertRoleExistsInRolesSchema(input.role, {
            allowInactiveIfUnchanged: Boolean(isSameRole),
        });
        validatedRole = resolved.roleName;
        validatedPlatformRoleId = resolved.platformRoleId ?? null;
        if (isSuperAdminRole(validatedRole) && !isSuperAdminRole(currentAuth.role)) {
            throw new UserServiceError("Only Super Admins can assign the Super Admin role", 403, "FORBIDDEN");
        }
        if (normalizeRoleName(validatedRole) !== normalizeRoleName(user.role) && user._id.toString() === currentAuth.userId) {
            throw new UserServiceError("You cannot change your own account type", 400, "CANNOT_CHANGE_OWN_ROLE");
        }
        if (!isSuperAdminRole(validatedRole) && isSuperAdminRole(user.role)) {
            const superAdminCount = await User.countDocuments({
                role: { $in: ["superadmin", "super_admin", "SuperAdmin", "Super Admin"] },
                isActive: true,
            });
            if (superAdminCount <= 1) {
                throw new UserServiceError("Cannot demote the only Super Admin account", 400, "CANNOT_DEMOTE_LAST_SUPERADMIN");
            }
        }
    }
    if (input.email && input.email !== user.email) {
        await assertUniqueUserContact({ email: input.email, excludeUserId: id });
        user.email = input.email;
    }
    if (input.name !== undefined) {
        user.name = toProperName(input.name);
    }
    if (input.phoneNumber !== undefined) {
        if (input.phoneNumber && input.phoneNumber !== user.phoneNumber) {
            await assertUniqueUserContact({ phoneNumber: input.phoneNumber, excludeUserId: id });
        }
        user.set("phoneNumber", input.phoneNumber);
    }
    if (input.projectIds !== undefined) {
        user.set("projectIds", input.projectIds);
    }
    if (input.phoneNumber !== undefined) {
        user.set("phoneNumber", input.phoneNumber);
    }
    let mustRevoke = false;
    let roleChanged = false;
    if (validatedRole !== undefined && (validatedRole !== user.role || String(validatedPlatformRoleId) !== String(user.platformRoleId))) {
        user.role = validatedRole;
        user.platformRoleId = validatedPlatformRoleId;
        if (isSuperAdminRole(validatedRole))
            user.set("projectRoles", []);
        roleChanged = true;
    }
    // CHANGED: projectIds became projectRoles. Sending it replaces the whole list; omit it to leave it unchanged.
    if (input.projectRoles !== undefined) {
        if (isSuperAdminRole(user.role)) {
            throw new UserServiceError("A Super Admin does not hold project roles", 400, "NOT_ALLOWED");
        }
        user.set("projectRoles", await buildProjectRoles(input.projectRoles, currentAuth));
    }
    let statusChanged = false;
    if (input.isActive !== undefined && input.isActive !== user.isActive) {
        if (!input.isActive) {
            await assertCanDeactivate(user, currentAuth);
            user.tokenVersion += 1;
            mustRevoke = true;
        }
        user.isActive = input.isActive;
        statusChanged = true;
    }
    await user.save();
    if (mustRevoke)
        await revokeSessions(user._id.toString());
    if (currentAuth?.userId) {
        await audit("user.updated", {
            actorId: currentAuth.userId,
            targetId: user._id,
            before: beforeSnapshot,
            after: {
                name: user.name,
                email: user.email,
                phoneNumber: user.phoneNumber ?? null,
                role: user.role,
                isActive: user.isActive,
            },
        });
    }
    if (roleChanged || statusChanged) {
        const permissions = await resolvePermissionsForUser(user);
        syncSocketUserRooms(user._id, user.role, user.platformRoleId);
        emitUserRoleUpdated(user._id, {
            userId: String(user._id),
            role: user.role,
            platformRoleId: user.platformRoleId ? String(user.platformRoleId) : null,
            permissions,
            isActive: user.isActive,
        });
        if (!user.isActive) {
            emitUserDeactivated(user._id, { reason: "Your account has been deactivated by an administrator." });
        }
    }
    return enrichUser(formatUser(user.toObject()));
}
export async function updateUserStatus(id, isActive, currentAuth) {
    const user = await User.findById(id);
    if (!user) {
        throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
    }
    const beforeSnapshot = {
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber ?? null,
        role: user.role,
        isActive: user.isActive,
    };
    if (isSuperAdminRole(user.role) && !isSuperAdminRole(currentAuth.role)) {
        throw new UserServiceError("Only Super Admins can change a Super Admin status", 403, "FORBIDDEN");
    }
    if (!isActive) {
        await assertCanDeactivate(user, currentAuth);
        user.tokenVersion += 1; // CHANGED: logs the user out on their next request
    }
    const previousStatus = user.isActive;
    user.isActive = isActive;
    await user.save();
    if (!isActive)
        await revokeSessions(user._id.toString()); // CHANGED: no new tokens via refresh
    if (currentAuth?.userId) {
        await audit("user.status_changed", {
            actorId: currentAuth.userId,
            targetId: user._id,
            before: { isActive: previousStatus },
            after: { isActive: user.isActive },
        });
    }
    const permissions = await resolvePermissionsForUser(user);
    emitUserRoleUpdated(user._id, {
        userId: String(user._id),
        role: user.role,
        platformRoleId: user.platformRoleId ? String(user.platformRoleId) : null,
        permissions,
        isActive: user.isActive,
    });
    if (!user.isActive) {
        emitUserDeactivated(user._id, { reason: "Your account has been deactivated by an administrator." });
    }
    return enrichUser(formatUser(user.toObject()));
}
export async function resetUserPassword(id, newPassword, currentAuth, logoutAllDevices = false) {
    const user = await User.findById(id);
    if (!user) {
        throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
    }
    if (isSuperAdminRole(user.role) && !isSuperAdminRole(currentAuth.role)) {
        throw new UserServiceError("Only Super Admins can reset a Super Admin password", 403, "FORBIDDEN");
    }
    user.passwordHash = await hashPassword(newPassword);
    if (logoutAllDevices) {
        user.tokenVersion += 1;
    }
    await user.save();
    if (logoutAllDevices) {
        await revokeSessions(user._id.toString());
        emitUserForceLogout(user._id, {
            reason: "Your password was reset by an administrator. Please log in again.",
        });
    }
    if (currentAuth?.userId) {
        await audit("user.password_reset", {
            actorId: currentAuth.userId,
            targetId: user._id,
            after: { logoutAllDevices: Boolean(logoutAllDevices) },
        });
    }
    return formatUser(user.toObject());
}
export async function deleteUser(id, currentAuth) {
    const user = await User.findById(id);
    if (!user) {
        throw new UserServiceError("User not found", 404, "USER_NOT_FOUND");
    }
    const beforeSnapshot = {
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber ?? null,
        role: user.role,
        isActive: user.isActive,
    };
    if (user._id.toString() === currentAuth.userId) {
        throw new UserServiceError("You cannot delete your own account", 400, "CANNOT_DELETE_SELF");
    }
    if (isSuperAdminRole(user.role)) {
        if (!isSuperAdminRole(currentAuth.role)) {
            throw new UserServiceError("Only Super Admins can delete a Super Admin account", 403, "FORBIDDEN");
        }
        const superAdminCount = await User.countDocuments({
            role: { $in: ["superadmin", "SuperAdmin", "Super Admin"] },
        });
        if (superAdminCount <= 1) {
            throw new UserServiceError("Cannot delete the only Super Admin account", 400, "CANNOT_DELETE_LAST_SUPERADMIN");
        }
    }
    await User.findByIdAndDelete(id);
    await RefreshSession.deleteMany({ userId: user._id }); // CHANGED: no orphan sessions
    if (currentAuth?.userId) {
        await audit("user.deleted", {
            actorId: currentAuth.userId,
            targetId: user._id,
            before: beforeSnapshot,
        });
    }
    return {
        id: user._id.toString(),
        deleted: true,
    };
}
