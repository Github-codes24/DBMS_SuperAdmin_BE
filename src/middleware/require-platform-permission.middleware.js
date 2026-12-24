import { User } from "../models/user.model.js";
import { resolvePermissionsForUser } from "../services/platform-role.service.js";
import { isSuperAdminRoleName } from "../constants/platform-modules.constant.js";

/**
 * Checks whether the authenticated user holds ANY of the given platform permissions
 * (e.g. "users:view" or ["projects:view", "dashboard:view"]).
 * Super Admins always pass. Having create/modify/delete on a module implies "view".
 */
export function requirePlatformPermission(...allowedChecks) {
  return async (_req, res, next) => {
    try {
      const auth = res.locals.auth;
      if (!auth?.userId) {
        return res.status(401).json({ success: false, message: "Authentication required" });
      }
      if (isSuperAdminRoleName(auth.role)) {
        return next();
      }
      const user = await User.findById(auth.userId)
        .select("role platformRoleId isActive")
        .lean();
      if (!user || !user.isActive) {
        return res.status(401).json({ success: false, message: "Account is unavailable" });
      }
      const perms = await resolvePermissionsForUser(user);
      const isAllowed = allowedChecks.some((perm) => {
        if (perms.includes(perm)) return true;
        const [mod, act] = String(perm).split(":");
        if (act === "view" && mod) {
          return ["view", "create", "modify", "delete"].some((a) => perms.includes(`${mod}:${a}`));
        }
        return false;
      });
      if (!isAllowed) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action",
        });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
