import { apiManager } from "../utils/api-manager.util.js";
import {
  createPlatformRoleSchema,
  listPlatformRolesQuerySchema,
  togglePlatformRoleStatusSchema,
  updatePlatformRoleSchema,
} from "../validators/platform-role.validator.js";
import * as svc from "../services/platform-role.service.js";

function actorId(req) {
  return req.user?._id ? String(req.user._id) : undefined;
}

export async function getModules(_req, res, next) {
  try {
    return apiManager.success(res, "Modules fetched successfully", svc.getModulesMetadata());
  } catch (e) {
    return next(e);
  }
}

export async function listRoles(req, res, next) {
  try {
    const parsed = listPlatformRolesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return apiManager.failure(res, "Invalid query parameters", 400, "VALIDATION_ERROR", parsed.error.issues);
    }
    const data = await svc.listPlatformRoles(parsed.data);
    return apiManager.success(res, "Roles fetched successfully", data);
  } catch (e) {
    return next(e);
  }
}

export async function getRole(req, res, next) {
  try {
    const data = await svc.getPlatformRoleById(req.params.roleId);
    return apiManager.success(res, "Role fetched successfully", data);
  } catch (e) {
    return next(e);
  }
}

export async function createRole(req, res, next) {
  try {
    const parsed = createPlatformRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return apiManager.failure(
        res,
        parsed.error.issues[0]?.message || "Invalid role payload",
        400,
        "VALIDATION_ERROR",
        parsed.error.issues
      );
    }
    const data = await svc.createPlatformRole(parsed.data, actorId(req));
    return apiManager.success(res, "Role created successfully", data, 201);
  } catch (e) {
    return next(e);
  }
}

export async function updateRole(req, res, next) {
  try {
    const parsed = updatePlatformRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return apiManager.failure(
        res,
        parsed.error.issues[0]?.message || "Invalid role update payload",
        400,
        "VALIDATION_ERROR",
        parsed.error.issues
      );
    }
    const data = await svc.updatePlatformRole(req.params.roleId, parsed.data, actorId(req));
    return apiManager.success(res, "Role updated successfully", data);
  } catch (e) {
    return next(e);
  }
}

export async function toggleRoleStatus(req, res, next) {
  try {
    const parsed = togglePlatformRoleStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return apiManager.failure(
        res,
        parsed.error.issues[0]?.message || "Invalid status payload",
        400,
        "VALIDATION_ERROR",
        parsed.error.issues
      );
    }
    const data = await svc.togglePlatformRoleStatus(req.params.roleId, parsed.data.isActive, actorId(req));
    return apiManager.success(res, "Role status updated successfully", data);
  } catch (e) {
    return next(e);
  }
}

export async function deleteRole(req, res, next) {
  try {
    const data = await svc.deletePlatformRole(req.params.roleId, actorId(req));
    return apiManager.success(res, "Role deleted successfully", data);
  } catch (e) {
    return next(e);
  }
}
