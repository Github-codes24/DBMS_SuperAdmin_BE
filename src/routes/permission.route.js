import { Router } from "express";
import { createPermission, getPermissions, } from "../controllers/permission.controller.js";
import { authenticate } from "../middleware/authenticate.middleware.js";
import { requireSuperAdmin } from "../middleware/require-super-admin.middleware.js";
const router = Router();
router.use(authenticate, requireSuperAdmin);
router.post("/", createPermission);
router.get("/", getPermissions);
export default router;
