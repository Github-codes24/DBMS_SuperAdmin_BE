import { Router } from "express";
import {
  createVendor,
  deleteVendor,
  getVendor,
  getVendorAudit,
  getVendors,
  resetPassword,
  updateVendor,
  updateVendorStatus,
} from "../controllers/vendor.controller.js";
import { authenticate } from "../middleware/authenticate.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { User } from "../models/user.model.js";
import { resolvePermissionsForUser } from "../services/platform-role.service.js";
import { isSuperAdminRoleName } from "../constants/platform-modules.constant.js";
import {
  createVendorSchema,
  deleteVendorSchema,
  getVendorSchema,
  listVendorsSchema,
  resetVendorPasswordSchema,
  updateVendorSchema,
  updateVendorStatusSchema,
} from "../validators/vendor.validator.js";

const router = Router();
router.use(authenticate);

function requireVendorPermission(actionKey) {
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
      const allowed =
        perms.includes(`vendors:${actionKey}`) ||
        (actionKey === "view" &&
          ["view", "create", "modify", "delete"].some((a) => perms.includes(`vendors:${a}`)));
      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `You do not have permission to ${actionKey} vendors`,
        });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

router.get("/", requireVendorPermission("view"), validate(listVendorsSchema), getVendors);
router.post("/", requireVendorPermission("create"), validate(createVendorSchema), createVendor);
router.get("/:id", requireVendorPermission("view"), validate(getVendorSchema), getVendor);
router.get("/:id/audit", requireVendorPermission("view"), validate(getVendorSchema), getVendorAudit);
router.put("/:id", requireVendorPermission("modify"), validate(updateVendorSchema), updateVendor);
router.patch("/:id/status", requireVendorPermission("modify"), validate(updateVendorStatusSchema), updateVendorStatus);
router.post("/:id/reset-password", requireVendorPermission("modify"), validate(resetVendorPasswordSchema), resetPassword);
router.delete("/:id", requireVendorPermission("delete"), validate(deleteVendorSchema), deleteVendor);

export default router;
