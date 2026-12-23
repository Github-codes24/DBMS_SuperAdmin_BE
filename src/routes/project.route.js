// import { Router } from "express";
// import {
//   createProject,
//   getMyProjects,
// } from "../controllers/project.controller.js";
// import { authenticate } from "../middleware/authenticate.middleware.js";
// import { requireSuperAdmin } from "../middleware/require-super-admin.middleware.js";
// import { validate } from "../middleware/validate.middleware.js";
// import { createProjectAdminSchema } from "../validators/project-admin.validator.js";
// import {
//   createProjectAdminController,
// } from "../controllers/project-admin.controller.js";
// const router = Router();
// // --------------------------------------------------
// // Routes accessible by Project Admin + SuperAdmin
// // --------------------------------------------------
// router.get("/me/projects", authenticate, getMyProjects);
// // --------------------------------------------------
// // SuperAdmin only routes
// // --------------------------------------------------
// router.use(authenticate, requireSuperAdmin);
// router.post("/create", createProject);
// router.post(
//   "/:projectId/admins",
//   validate(createProjectAdminSchema),
//   createProjectAdminController,
// );
// export default router;
