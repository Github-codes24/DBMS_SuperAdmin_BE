import { Router } from "express";
import { getReport, exportReport, getRolesReportController, } from "../controllers/report.controller.js";
import { authenticate } from "../middleware/authenticate.middleware.js";
const router = Router();
router.get("/", authenticate, getReport);
router.get("/export", authenticate, exportReport);
router.get("/roles", authenticate, getRolesReportController);
export default router;
