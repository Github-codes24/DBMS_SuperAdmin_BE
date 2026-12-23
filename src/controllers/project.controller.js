// controllers/project.controller.ts
import * as svc from "../services/project.service.js";
import { actorId, param } from "../utils/request.util.js";
import { ok, wrap } from "./helpers.controller.js";
/** GET /api/platform/projects/stats */
export const getProjectStats = wrap(async (_req, res) => ok(res, await svc.getProjectStats()));
/** GET /api/platform/projects */
export const getProjects = wrap(async (req, res) => ok(res, await svc.getProjects(req.query)));
/** GET /api/platform/projects/:projectId */
export const getProjectById = wrap(async (req, res) => ok(res, await svc.getProjectById(param(req, "projectId"))));
/** GET /api/platform/projects-with-roles */
export const getProjectsWithRoles = wrap(async (_req, res) => ok(res, await svc.getProjectsWithRoles()));
// Get project Role for the particular projects.
export const getRolesByProject = wrap(async (req, res) => ok(res, await svc.getRolesByProject(req.params.projectId)));
/** POST /api/platform/projects */
export const createProject = wrap(async (req, res) => ok(res, await svc.createProject({ ...req.body, createdBy: actorId(req) }), 201));
/** PATCH /api/platform/projects/:projectId */
export const updateProject = wrap(async (req, res) => ok(res, await svc.updateProject(param(req, "projectId"), req.body, actorId(req))));
/** DELETE /api/platform/projects/:projectId */
export const deleteProject = wrap(async (req, res) => ok(res, await svc.deleteProject(param(req, "projectId"), actorId(req))));
