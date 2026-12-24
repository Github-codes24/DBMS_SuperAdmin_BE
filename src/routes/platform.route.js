// routes/platform.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/authenticate.middleware.js";
import { requireSuperAdmin } from "../middleware/require-super-admin.middleware.js";
import { requirePlatformPermission } from "../middleware/require-platform-permission.middleware.js";
import { validate, objectIdParams } from "../middleware/validate.middleware.js";
import * as v from "../validators/rbac.validator.js";
import * as project from "../controllers/project.controller.js";
import * as role from "../controllers/role.controller.js";
import * as mod from "../controllers/module.controller.js";
import * as pu from "../controllers/project-admin.controller.js";
import { getRolesByProject } from "../controllers/project.controller.js";
import { getAllRoles } from "../services/role.service.js";
const platform = Router();
// Get all the roles (for user dropdowns & platform role listings)
platform.get("/roles", async (_req, res, next) => {
    try {
        res.json({ success: true, data: await getAllRoles() });
    }
    catch (e) {
        next(e);
    }
});
platform.use(authenticate);
// ── PROJECT MANAGEMENT ──────────────────────────────────────────────────────
/** Summary metrics across all projects (for dashboard metric cards) */
platform.get("/projects/stats", requirePlatformPermission("projects:view", "dashboard:view"), project.getProjectStats);
/** List all tenant projects */
platform.get("/projects", requirePlatformPermission("projects:view", "dashboard:view", "users:view", "vendors:view", "reports:view"), project.getProjects);
/** Create a new tenant project */
platform.post("/projects", requirePlatformPermission("projects:create"), validate(v.createProjectDto), project.createProject);
/** Projects with their roles (for dropdowns) */
platform.get("/projects-with-roles", requirePlatformPermission("projects:view", "users:view", "roles:view"), project.getProjectsWithRoles);
// fetch role from the projects 
platform.get("/projects/:projectId/roles", requirePlatformPermission("projects:view", "roles:view"), getRolesByProject);
/** Get single tenant project details */
platform.get("/projects/:projectId", requirePlatformPermission("projects:view", "dashboard:view", "users:view", "vendors:view"), objectIdParams("projectId"), project.getProjectById);
/** Update a project's details */
platform.patch("/projects/:projectId", requirePlatformPermission("projects:modify"), objectIdParams("projectId"), validate(v.updateProjectDto), project.updateProject);
/** Delete a tenant project */
platform.delete("/projects/:projectId", requirePlatformPermission("projects:delete"), objectIdParams("projectId"), project.deleteProject);
platform.use(requireSuperAdmin);
// ── PROJECT ADMIN MANAGEMENT ──────────────────────────────────────────────────
/** List all Project Admins (for dropdowns and admin management) */
platform.get("/project-admins", pu.listProjectAdmins);
platform.get("/admins", pu.listProjectAdmins);
/** Create a new Project Admin */
platform.post("/project-admins", pu.createProjectAdmin);
platform.post("/admins", pu.createProjectAdmin);
/** Update a Project Admin */
platform.patch("/project-admins/:adminId", objectIdParams("adminId"), pu.updateProjectAdmin);
platform.patch("/admins/:adminId", objectIdParams("adminId"), pu.updateProjectAdmin);
/** Delete a Project Admin */
platform.delete("/project-admins/:adminId", objectIdParams("adminId"), pu.deleteProjectAdmin);
platform.delete("/admins/:adminId", objectIdParams("adminId"), pu.deleteProjectAdmin);
// ── GLOBAL ACTION MANAGEMENT ─────────────────────────────────────────────────
platform.get("/actions", mod.listActions);
platform.post("/actions", validate(v.createActionDto), mod.createAction);
platform.patch("/actions/:key", validate(v.updateActionDto), mod.updateAction);
// ── PROJECT MODULE MANAGEMENT ────────────────────────────────────────────────
const p = "/projects/:projectId";
platform.get(`${p}/modules`, objectIdParams("projectId"), mod.listModules);
platform.get(`${p}/modules/by-panel`, objectIdParams("projectId"), mod.listModulesByPanel);
platform.post(`${p}/modules/bulk`, objectIdParams("projectId"), validate(v.bulkModulesDto), mod.createModules);
platform.patch(`${p}/modules/:moduleId`, objectIdParams("projectId", "moduleId"), validate(v.updateModuleDto), mod.updateModule);
platform.put(`${p}/modules/:moduleId/actions`, objectIdParams("projectId", "moduleId"), validate(v.moduleActionsDto), mod.setModuleActions);
// ── PROJECT ROLE MANAGEMENT ──────────────────────────────────────────────────
platform.get(`${p}/roles`, objectIdParams("projectId"), role.listRoles);
platform.post(`${p}/roles`, objectIdParams("projectId"), validate(v.createRoleDto), role.createRole);
platform.get(`${p}/roles/:roleId`, objectIdParams("projectId", "roleId"), role.getRole);
platform.patch(`${p}/roles/:roleId`, objectIdParams("projectId", "roleId"), validate(v.updateRoleDto), role.updateRole);
platform.delete(`${p}/roles/:roleId`, objectIdParams("projectId", "roleId"), role.deleteRole);
platform.get(`${p}/roles/:roleId/matrix`, objectIdParams("projectId", "roleId"), role.getMatrix);
platform.put(`${p}/roles/:roleId/permissions`, objectIdParams("projectId", "roleId"), validate(v.savePermissionsDto), role.savePermissions);
// ── PROJECT USER MANAGEMENT ──────────────────────────────────────────────────
platform.get(`${p}/users`, objectIdParams("projectId"), pu.getProjectUsers);
platform.post(`${p}/users`, objectIdParams("projectId"), validate(v.createProjectUserDto), pu.createProjectUser);
platform.put(`${p}/users/:userId/role`, objectIdParams("projectId", "userId"), validate(v.assignRoleDto), pu.assignRole);
platform.patch(`${p}/users/:userId/access`, objectIdParams("projectId", "userId"), validate(v.activeDto), pu.setProjectAccess);
platform.patch("/users/:userId/active", objectIdParams("userId"), validate(v.activeDto), pu.setUserActive);
export default platform;
