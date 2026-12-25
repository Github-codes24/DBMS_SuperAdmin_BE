import { AuthServiceError, refreshUserTokens, loginUser, loginVendor, loginTelecaller, logoutUser, getAdminProfile as getAdminProfileService, getMyPermissions as getMyPermissionsService, changePassword, } from "../services/auth.service.js";
import { apiManager } from "../utils/api-manager.util.js";
export const login = async (req, res, next) => {
    try {
        const body = (res.locals.validated?.body ?? req.body);
        const forwardedFor = req.headers["x-forwarded-for"];
        const ip = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor?.split(",")[0])?.trim() ||
            req.ip ||
            req.socket?.remoteAddress ||
            null;
        const device = req.headers["user-agent"] || null;
        const result = await loginUser(body.email, body.password, {
            ip,
            device,
            rememberMe: Boolean(body.rememberMe),
        });
        return apiManager.success(res, "Login successful", result);
    }
    catch (error) {
        console.error("[Login Error]", error);
        if (error instanceof AuthServiceError || error?.statusCode) {
            return apiManager.failure(res, error.message, error.statusCode || 401, error.code || "INVALID_CREDENTIALS");
        }
        return apiManager.failure(res, error?.message || "Login failed", 500, "LOGIN_ERROR", { message: error?.message, name: error?.name, stack: error?.stack });
    }
};
export const vendorLogin = async (req, res) => {
    try {
        const body = (res.locals.validated?.body ?? req.body);
        const forwardedFor = req.headers["x-forwarded-for"];
        const ip = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor?.split(",")[0])?.trim() ||
            req.ip ||
            req.socket?.remoteAddress ||
            null;
        const device = req.headers["user-agent"] || null;
        const result = await loginVendor(body.email, body.password, {
            ip,
            device,
            rememberMe: Boolean(body.rememberMe),
        });
        return apiManager.success(res, "Vendor login successful", result);
    }
    catch (error) {
        console.error("[Vendor Login Error]", error);
        if (error instanceof AuthServiceError || error?.statusCode) {
            return apiManager.failure(res, error.message, error.statusCode || 401, error.code || "INVALID_CREDENTIALS");
        }
        return apiManager.failure(res, error?.message || "Login failed", 500, "LOGIN_ERROR");
    }
};
export const telecallerLogin = async (req, res) => {
    try {
        const body = (res.locals.validated?.body ?? req.body);
        const forwardedFor = req.headers["x-forwarded-for"];
        const ip = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor?.split(",")[0])?.trim() ||
            req.ip ||
            req.socket?.remoteAddress ||
            null;
        const device = req.headers["user-agent"] || null;
        const result = await loginTelecaller(body.email, body.password, {
            ip,
            device,
            rememberMe: Boolean(body.rememberMe),
        });
        return apiManager.success(res, "Telecaller login successful", result);
    }
    catch (error) {
        console.error("[Telecaller Login Error]", error);
        if (error instanceof AuthServiceError || error?.statusCode) {
            return apiManager.failure(res, error.message, error.statusCode || 401, error.code || "INVALID_CREDENTIALS");
        }
        return apiManager.failure(res, error?.message || "Login failed", 500, "LOGIN_ERROR");
    }
};
export const refreshToken = async (req, res, next) => {
    try {
        const { refreshToken } = req.body ?? {};
        if (typeof refreshToken !== "string" ||
            !refreshToken.trim()) {
            return apiManager.failure(res, "Refresh token is required", 400, "REFRESH_TOKEN_REQUIRED");
        }
        const result = await refreshUserTokens(refreshToken);
        return apiManager.success(res, "Access token refreshed successfully", result);
    }
    catch (error) {
        if (error instanceof AuthServiceError) {
            return apiManager.failure(res, error.message, error.statusCode, error.code);
        }
        return next(error);
    }
};
export const getMyPermissions = async (_req, res, next) => {
    try {
        const userId = res.locals.auth?.userId;
        if (!userId) {
            return apiManager.failure(res, "Unauthorized", 401, "UNAUTHORIZED");
        }
        const result = await getMyPermissionsService(userId, res.locals.auth?.accountType || "user");
        return apiManager.success(res, "Permissions fetched successfully", result);
    }
    catch (error) {
        if (error instanceof AuthServiceError) {
            return apiManager.failure(res, error.message, error.statusCode, error.code);
        }
        return next(error);
    }
};
export const getAdminProfile = async (_req, res, next) => {
    try {
        const auth = res.locals.auth;
        if (!auth?.userId) {
            return apiManager.failure(res, "Authentication required", 401, "AUTHENTICATION_REQUIRED");
        }
        const admin = await getAdminProfileService(auth.userId);
        return apiManager.
            success(res, "Admin profile fetched", admin);
    }
    catch (error) {
        if (error instanceof AuthServiceError) {
            return apiManager.failure(res, error.message, error.statusCode, error.code);
        }
        return next(error);
    }
};
// export const logout: RequestHandler = async (_req, res, next) => {
//   try {
//     await logoutUser();
//     return apiManager.success(
//       res,
//       "Logout successful",
//       null,
//     );
//   } catch (error: unknown) {
//     return next(error);
//   }
// };
export const logout = async (req, res, next) => {
    try {
        const auth = res.locals.auth;
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return apiManager.failure(res, "Refresh token is required", 400, "REFRESH_TOKEN_REQUIRED");
        }
        await logoutUser(auth.userId, refreshToken);
        return apiManager.success(res, "Logout successful", null);
    }
    catch (error) {
        if (error instanceof AuthServiceError) {
            return apiManager.failure(res, error.message, error.statusCode, error.code);
        }
        return next(error);
    }
};
export const changePasswordController = async (_req, res, next) => {
    try {
        const auth = res.locals.auth;
        const validated = res.locals.validated;
        const { currentPassword, newPassword } = validated.body;
        await changePassword(auth.userId, currentPassword, newPassword);
        return apiManager.success(res, "Password changed successfully. Please log in again.", null);
    }
    catch (error) {
        if (error instanceof AuthServiceError) {
            return apiManager.failure(res, error.message, error.statusCode, error.code);
        }
        return next(error);
    }
};
