import { Router } from "express";
import { createUser, deleteUser, getUser, getUserAudit, getUsers, resetPassword, updateUser, updateUserStatus, } from "../controllers/user.controller.js";
import { authenticate } from "../middleware/authenticate.middleware.js";
import { requirePlatformPermission } from "../middleware/require-platform-permission.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { createUserSchema, deleteUserSchema, getUserSchema, listUsersSchema, resetPasswordSchema, updateUserSchema, updateUserStatusSchema, } from "../validators/user.validator.js";
const router = Router();
router.use(authenticate);
// List users with filtering, searching, and pagination
console.log("Registering user routes");
router.get("/", requirePlatformPermission("users:view", "dashboard:view", "reports:view"), validate(listUsersSchema), getUsers);
// Create new user
router.post("/", requirePlatformPermission("users:create"), validate(createUserSchema), createUser);
// Get specific user by ID
router.get("/:id", requirePlatformPermission("users:view"), validate(getUserSchema), getUser);
// Get user audit logs
router.get("/:id/audit", requirePlatformPermission("users:view"), validate(getUserSchema), getUserAudit);
// Update user details
router.put("/:id", requirePlatformPermission("users:modify"), validate(updateUserSchema), updateUser);
// Toggle user active / inactive status
router.patch("/:id/status", requirePlatformPermission("users:modify"), validate(updateUserStatusSchema), updateUserStatus);
// Reset user password
router.post("/:id/reset-password", requirePlatformPermission("users:modify"), validate(resetPasswordSchema), resetPassword);
// Delete user
router.delete("/:id", requirePlatformPermission("users:delete"), validate(deleteUserSchema), deleteUser);
export default router;
