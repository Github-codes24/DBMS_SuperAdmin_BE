import { PlatformRole } from "../models/platform-role.model.js";
import { User } from "../models/user.model.js";
import { httpError } from "../utils/http-error.util.js";
import {
  ALL_PLATFORM_PERMISSIONS,
  PLATFORM_ACTIONS,
  SIDEBAR_MODULES,
  isSuperAdminRoleName,
  normalizeRoleName,
} from "../constants/platform-modules.constant.js";
import { emitRolePermissionsUpdated } from "../socket/socket.js";
import { audit as logAudit } from "./audit.service.js";

export async function ensureSuperAdminRole() {
  const existing = await PlatformRole.findOne({ name: "super_admin" });
  if (existing) {
    const needsSync =
      !existing.isSystem ||
      !existing.isActive ||
      !existing.displayName ||
      existing.permissions.length !== ALL_PLATFORM_PERMISSIONS.length;
    if (needsSync) {
      existing.isSystem = true;
      existing.isActive = true;
      existing.displayName = existing.displayName || "Super Admin";
      existing.permissions = [...ALL_PLATFORM_PERMISSIONS];
      await existing.save();
    }
    return existing;
  }

  return PlatformRole.create({
    name: "super_admin",
    displayName: "Super Admin",
    description: "Predefined Platform Super Admin with full access to all modules",
    permissions: [...ALL_PLATFORM_PERMISSIONS],
    isActive: true,
    isSystem: true,
  });
}

export async function resolvePermissionsForUser(user) {
  if (!user) return [];
  if (isSuperAdminRoleName(user.role)) {
    return [...ALL_PLATFORM_PERMISSIONS];
  }

  let roleDoc = null;
  if (user.platformRoleId) {
    roleDoc = await PlatformRole.findById(user.platformRoleId)
      .select("name permissions isActive isSystem")
      .lean();
  }
  if (!roleDoc && user.role) {
    const norm = normalizeRoleName(user.role);
    roleDoc = await PlatformRole.findOne({ name: norm })
      .select("name permissions isActive isSystem")
      .lean();
  }

  if (!roleDoc) return [];
  if (isSuperAdminRoleName(roleDoc.name) || roleDoc.isSystem) {
    return [...ALL_PLATFORM_PERMISSIONS];
  }
  // Note: Existing users keep their role's permissions even if the role is marked inactive!
  return Array.isArray(roleDoc.permissions) ? roleDoc.permissions : [];
}

export function getModulesMetadata() {
  return {
    modules: SIDEBAR_MODULES,
    actions: PLATFORM_ACTIONS,
  };
}

export async function listPlatformRoles(query = {}) {
  await ensureSuperAdminRole();

  const filter = {};
  if (query.activeOnly) {
    filter.isActive = true;
  } else if (query.status === "active") {
    filter.isActive = true;
  } else if (query.status === "inactive") {
    filter.isActive = false;
  }

  if (query.search && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const normSearch = normalizeRoleName(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { displayName: { $regex: escaped, $options: "i" } },
      ...(normSearch ? [{ name: { $regex: normSearch, $options: "i" } }] : []),
      { description: { $regex: escaped, $options: "i" } },
    ];
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;
  const skip = (page - 1) * limit;

  const [total, docs] = await Promise.all([
    PlatformRole.countDocuments(filter),
    PlatformRole.find(filter)
      .populate("createdBy", "name email")
      .sort({ isSystem: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  // Calculate assigned user count per role
  const rolesWithCounts = await Promise.all(
    docs.map(async (role) => {
      const assignedUserCount = await User.countDocuments({
        $or: [
          { platformRoleId: role._id },
          { role: role.name },
          ...(role.name === "super_admin" ? [{ role: "superadmin" }] : []),
        ],
      });
      return {
        id: String(role._id),
        name: role.name,
        displayName: role.displayName || role.name,
        description: role.description || "",
        permissions: role.permissions || [],
        isActive: role.isActive !== false,
        isSystem: Boolean(role.isSystem),
        assignedUserCount,
        createdBy: role.createdBy
          ? {
              id: String(role.createdBy._id),
              name: role.createdBy.name || role.createdBy.email || "Unknown",
              email: role.createdBy.email || "",
            }
          : null,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
      };
    })
  );

  return {
    roles: rolesWithCounts,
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

export async function getPlatformRoleById(roleId) {
  await ensureSuperAdminRole();
  const role = await PlatformRole.findById(roleId)
    .populate("createdBy", "name email")
    .lean();
  if (!role) {
    throw httpError(404, "ROLE_NOT_FOUND", "Role not found");
  }
  const assignedUsersDocs = await User.find({
    $or: [
      { platformRoleId: role._id },
      { role: role.name },
      ...(role.name === "super_admin" ? [{ role: "superadmin" }] : []),
    ],
  })
    .select("name email isActive role")
    .sort({ createdAt: -1 })
    .lean();

  return {
    id: String(role._id),
    name: role.name,
    displayName: role.displayName || role.name,
    description: role.description || "",
    permissions: role.permissions || [],
    isActive: role.isActive !== false,
    isSystem: Boolean(role.isSystem),
    assignedUserCount: assignedUsersDocs.length,
    assignedUsers: assignedUsersDocs.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      isActive: u.isActive !== false,
      role: u.role,
    })),
    createdBy: role.createdBy
      ? {
          id: String(role.createdBy._id),
          name: role.createdBy.name || role.createdBy.email || "Unknown",
          email: role.createdBy.email || "",
        }
      : null,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}

function withImpliedViewPermissions(perms = []) {
  const set = new Set(Array.isArray(perms) ? perms : []);
  for (const p of [...set]) {
    const [mod, act] = String(p).split(":");
    if (mod && act && act !== "view") {
      set.add(`${mod}:view`);
    }
  }
  return [...set];
}

function toProperName(val) {
  return String(val || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export async function createPlatformRole(input, actorId) {
  await ensureSuperAdminRole();
  const normalizedName = normalizeRoleName(input.name);
  if (!normalizedName || normalizedName.length < 2) {
    throw httpError(400, "INVALID_ROLE_NAME", "Role name must contain at least 2 alphanumeric characters");
  }
  if (isSuperAdminRoleName(normalizedName)) {
    throw httpError(409, "ROLE_RESERVED", "The super_admin role is predefined and reserved");
  }

  const existing = await PlatformRole.findOne({ name: normalizedName }).lean();
  if (existing) {
    throw httpError(409, "ROLE_EXISTS", `Role '${normalizedName}' already exists`);
  }

  const rawDisplayName = toProperName(input.name);
  const role = await PlatformRole.create({
    name: normalizedName,
    displayName: rawDisplayName || normalizedName,
    description: input.description ?? "",
    permissions: withImpliedViewPermissions(input.permissions ?? []),
    isActive: input.isActive ?? true,
    isSystem: false,
    createdBy: actorId || null,
  });

  await role.populate("createdBy", "name email");

  await logAudit("platform_role.created", {
    actorId,
    targetId: role._id,
    meta: { name: role.name, displayName: role.displayName, permissions: role.permissions },
  });

  return {
    id: String(role._id),
    name: role.name,
    displayName: role.displayName || role.name,
    description: role.description,
    permissions: role.permissions,
    isActive: role.isActive,
    isSystem: role.isSystem,
    assignedUserCount: 0,
    createdBy: role.createdBy
      ? {
          id: String(role.createdBy._id),
          name: role.createdBy.name || role.createdBy.email || "Unknown",
          email: role.createdBy.email || "",
        }
      : null,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}

export async function updatePlatformRole(roleId, input, actorId) {
  const role = await PlatformRole.findById(roleId);
  if (!role) {
    throw httpError(404, "ROLE_NOT_FOUND", "Role not found");
  }
  if (role.isSystem || isSuperAdminRoleName(role.name)) {
    throw httpError(403, "SYSTEM_ROLE_LOCKED", "The predefined super_admin role cannot be modified");
  }

  const oldName = role.name;
  if (input.name !== undefined) {
    const normalizedName = normalizeRoleName(input.name);
    if (!normalizedName || normalizedName.length < 2) {
      throw httpError(400, "INVALID_ROLE_NAME", "Role name must contain at least 2 alphanumeric characters");
    }
    if (isSuperAdminRoleName(normalizedName)) {
      throw httpError(409, "ROLE_RESERVED", "Cannot rename a role to super_admin");
    }
    if (normalizedName !== oldName) {
      const dup = await PlatformRole.findOne({ name: normalizedName, _id: { $ne: role._id } }).lean();
      if (dup) {
        throw httpError(409, "ROLE_EXISTS", `Role '${normalizedName}' already exists`);
      }
      role.name = normalizedName;
    }
    role.displayName = toProperName(input.name) || role.name;
  }

  if (input.description !== undefined) {
    role.description = input.description;
  }
  if (input.permissions !== undefined) {
    role.permissions = withImpliedViewPermissions(input.permissions);
  }
  if (input.isActive !== undefined) {
    role.isActive = input.isActive;
  }

  await role.save();

  // Keep User.role in sync if role was renamed
  if (role.name !== oldName) {
    await User.updateMany(
      { $or: [{ platformRoleId: role._id }, { role: oldName }] },
      { $set: { role: role.name, platformRoleId: role._id } }
    );
  }

  // Real-time WebSocket notification to all logged-in users holding this role
  emitRolePermissionsUpdated(role._id, oldName, {
    roleId: String(role._id),
    role: role.name,
    permissions: role.permissions,
    isActive: role.isActive,
  });
  if (role.name !== oldName) {
    emitRolePermissionsUpdated(role._id, role.name, {
      roleId: String(role._id),
      role: role.name,
      permissions: role.permissions,
      isActive: role.isActive,
    });
  }

  await logAudit("platform_role.updated", {
    actorId,
    targetId: role._id,
    meta: { name: role.name, permissions: role.permissions, isActive: role.isActive },
  });

  const assignedUserCount = await User.countDocuments({
    $or: [{ platformRoleId: role._id }, { role: role.name }],
  });

  return {
    id: String(role._id),
    name: role.name,
    displayName: role.displayName || role.name,
    description: role.description,
    permissions: role.permissions,
    isActive: role.isActive,
    isSystem: role.isSystem,
    assignedUserCount,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}

export async function togglePlatformRoleStatus(roleId, isActive, actorId) {
  const role = await PlatformRole.findById(roleId);
  if (!role) {
    throw httpError(404, "ROLE_NOT_FOUND", "Role not found");
  }
  if (role.isSystem || isSuperAdminRoleName(role.name)) {
    throw httpError(403, "SYSTEM_ROLE_LOCKED", "The predefined super_admin role cannot be deactivated");
  }

  role.isActive = Boolean(isActive);
  await role.save();

  await logAudit("platform_role.status_changed", {
    actorId,
    targetId: role._id,
    meta: { name: role.name, isActive: role.isActive },
  });

  const assignedUserCount = await User.countDocuments({
    $or: [{ platformRoleId: role._id }, { role: role.name }],
  });

  return {
    id: String(role._id),
    name: role.name,
    displayName: role.displayName || role.name,
    description: role.description,
    permissions: role.permissions,
    isActive: role.isActive,
    isSystem: role.isSystem,
    assignedUserCount,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}

export async function deletePlatformRole(roleId, actorId) {
  const role = await PlatformRole.findById(roleId);
  if (!role) {
    throw httpError(404, "ROLE_NOT_FOUND", "Role not found");
  }
  if (role.isSystem || isSuperAdminRoleName(role.name)) {
    throw httpError(403, "SYSTEM_ROLE_LOCKED", "The predefined super_admin role cannot be deleted");
  }

  const assignedUserCount = await User.countDocuments({
    $or: [{ platformRoleId: role._id }, { role: role.name }],
  });

  if (assignedUserCount > 0) {
    throw httpError(
      409,
      "ROLE_IN_USE",
      `Cannot delete role '${role.name}' because it is currently assigned to ${assignedUserCount} user(s). Reassign those users first.`
    );
  }

  await PlatformRole.deleteOne({ _id: role._id });

  await logAudit("platform_role.deleted", {
    actorId,
    targetId: role._id,
    meta: { name: role.name },
  });

  return { deleted: true, id: String(role._id), name: role.name };
}
