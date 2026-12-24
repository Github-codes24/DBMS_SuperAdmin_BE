import { Router } from "express";
import {
  createTelecaller,
  deleteTelecaller,
  getTelecaller,
  getTelecallerAudit,
  getTelecallers,
  resetPassword,
  updateTelecaller,
  updateTelecallerStatus,
} from "../controllers/telecaller.controller.js";
import { authenticate } from "../middleware/authenticate.middleware.js";
import { requirePlatformPermission } from "../middleware/require-platform-permission.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createTelecallerSchema,
  deleteTelecallerSchema,
  getTelecallerSchema,
  listTelecallersSchema,
  resetTelecallerPasswordSchema,
  updateTelecallerSchema,
  updateTelecallerStatusSchema,
} from "../validators/telecaller.validator.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePlatformPermission("telecallers:view"), validate(listTelecallersSchema), getTelecallers);
router.post("/", requirePlatformPermission("telecallers:create"), validate(createTelecallerSchema), createTelecaller);
router.get("/:id", requirePlatformPermission("telecallers:view"), validate(getTelecallerSchema), getTelecaller);
router.get("/:id/audit", requirePlatformPermission("telecallers:view"), validate(getTelecallerSchema), getTelecallerAudit);
router.put("/:id", requirePlatformPermission("telecallers:modify"), validate(updateTelecallerSchema), updateTelecaller);
router.patch("/:id/status", requirePlatformPermission("telecallers:modify"), validate(updateTelecallerStatusSchema), updateTelecallerStatus);
router.post("/:id/reset-password", requirePlatformPermission("telecallers:modify"), validate(resetTelecallerPasswordSchema), resetPassword);
router.delete("/:id", requirePlatformPermission("telecallers:delete"), validate(deleteTelecallerSchema), deleteTelecaller);

export default router;
