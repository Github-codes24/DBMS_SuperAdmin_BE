import { Router } from "express";
import { authenticate } from "../middleware/authenticate.middleware.js";
import { objectIdParams } from "../middleware/validate.middleware.js";
import * as ctl from "../controllers/platform-role.controller.js";

const router = Router();

router.use(authenticate);

router.get("/modules", ctl.getModules);
router.get("/", ctl.listRoles);
router.post("/", ctl.createRole);
router.get("/:roleId", objectIdParams("roleId"), ctl.getRole);
router.patch("/:roleId", objectIdParams("roleId"), ctl.updateRole);
router.patch("/:roleId/status", objectIdParams("roleId"), ctl.toggleRoleStatus);
router.delete("/:roleId", objectIdParams("roleId"), ctl.deleteRole);

export default router;
