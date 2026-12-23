import { apiManager } from "../utils/api-manager.util.js";
export const authorize = (...allowedRoles) => {
    return (_req, res, next) => {
        const auth = res.locals.auth;
        if (!auth || !auth.role) {
            return apiManager.failure(res, "Authentication required", 401, "AUTHENTICATION_REQUIRED");
        }
        const cleanAuthRole = auth.role.trim().toLowerCase().replace(/[\s-_]/g, "");
        const cleanAllowed = allowedRoles.map((r) => r.trim().toLowerCase().replace(/[\s-_]/g, ""));
        if (!cleanAllowed.includes(cleanAuthRole) && !allowedRoles.includes(auth.role)) {
            return apiManager.failure(res, "You do not have permission to access this resource", 403, "FORBIDDEN");
        }
        return next();
    };
};
