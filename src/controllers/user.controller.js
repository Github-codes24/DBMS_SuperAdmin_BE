import { createUser as createUserService, deleteUser as deleteUserService, getUserById, getUserAuditLogs as getUserAuditLogsService, listUsers, resetUserPassword as resetUserPasswordService, updateUser as updateUserService, updateUserStatus as updateUserStatusService, UserServiceError, } from "../services/user.service.js";
import { apiManager } from "../utils/api-manager.util.js";
function handleUserError(error, res, next) {
    if (error instanceof UserServiceError) {
        return apiManager.failure(res, error.message, error.statusCode, error.code);
    }
    return next(error);
}
export const getUsers = async (_req, res, next) => {
    try {
        console.log("4. Controller started");
        const validated = res.locals.validated;
        const auth = res.locals.auth;
        const result = await listUsers(validated.query, auth);
        console.log("Before success:", res.headersSent);
        return apiManager.success(res, "Users retrieved successfully", result);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
export const getUser = async (_req, res, next) => {
    try {
        const validated = res.locals.validated;
        const result = await getUserById(validated.params.id);
        return apiManager.success(res, "User retrieved successfully", result);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
export const createUser = async (_req, res, next) => {
    try {
        const validated = res.locals.validated;
        const auth = res.locals.auth;
        const result = await createUserService(validated.body, auth);
        return apiManager.success(res, "User created successfully", result, 201);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
export const updateUser = async (_req, res, next) => {
    try {
        const validated = res.locals.validated;
        const auth = res.locals.auth;
        const result = await updateUserService(validated.params.id, validated.body, auth);
        return apiManager.success(res, "User updated successfully", result);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
export const updateUserStatus = async (_req, res, next) => {
    try {
        const validated = res.locals.validated;
        const auth = res.locals.auth;
        const result = await updateUserStatusService(validated.params.id, validated.body.isActive, auth);
        return apiManager.success(res, "User status updated successfully", result);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
export const resetPassword = async (_req, res, next) => {
    try {
        const validated = res.locals.validated;
        const auth = res.locals.auth;
        const result = await resetUserPasswordService(validated.params.id, validated.body.password, auth, Boolean(validated.body.logoutAllDevices));
        return apiManager.success(res, "User password reset successfully", result);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
export const deleteUser = async (_req, res, next) => {
    try {
        const validated = res.locals.validated;
        const auth = res.locals.auth;
        const result = await deleteUserService(validated.params.id, auth);
        return apiManager.success(res, "User deleted successfully", result);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
export const getUserAudit = async (req, res, next) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
        const result = await getUserAuditLogsService(req.params.id, page, limit);
        return apiManager.success(res, "User audit logs fetched successfully", result);
    }
    catch (error) {
        return handleUserError(error, res, next);
    }
};
