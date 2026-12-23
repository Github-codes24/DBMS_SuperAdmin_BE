import { reportQuerySchema } from "../validators/report.validator.js";
import { getUsersReport, exportUsersReport, getRolesReport, } from "../services/report.service.js";
import { audit } from "../services/audit.service.js";
export async function getReport(req, res, next) {
    try {
        const parsed = reportQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid report filters",
                errors: parsed.error.issues.map((i) => ({
                    field: i.path.join("."),
                    message: i.message,
                })),
            });
        }
        // only "users" exists today; add more report types here later
        const data = await getUsersReport(parsed.data);
        const actorId = res.locals.auth?.userId || req.user?.userId;
        if (actorId) {
            await audit("report.generated", {
                actorId,
                projectId: parsed.data.projectId || undefined,
                after: { type: parsed.data.type || "users", status: parsed.data.status || "all" },
            });
        }
        return res.json({
            success: true,
            message: "Report generated successfully",
            data,
        });
    }
    catch (err) {
        next(err);
    }
}
export async function exportReport(req, res, next) {
    try {
        const parsed = reportQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid report filters",
                errors: parsed.error.issues.map((i) => ({
                    field: i.path.join("."),
                    message: i.message,
                })),
            });
        }
        const csv = await exportUsersReport(parsed.data);
        const actorId = res.locals.auth?.userId || req.user?.userId;
        if (actorId) {
            await audit("report.exported", {
                actorId,
                projectId: parsed.data.projectId || undefined,
                after: { type: parsed.data.type || "users", format: "csv" },
            });
        }
        const filename = `users-report-${new Date()
            .toISOString()
            .slice(0, 10)}.csv`;
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        return res.send(csv);
    }
    catch (err) {
        next(err);
    }
}
export async function getRolesReportController(req, res, next) {
    try {
        const parsed = reportQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid report filters",
                errors: parsed.error.issues.map((i) => ({
                    field: i.path.join("."),
                    message: i.message,
                })),
            });
        }
        const data = await getRolesReport(parsed.data);
        const actorId = res.locals.auth?.userId || req.user?.userId;
        if (actorId) {
            await audit("report.roles_viewed", {
                actorId,
                projectId: parsed.data.projectId || undefined,
                after: { type: "roles" },
            });
        }
        return res.json({
            success: true,
            message: "Role-wise user report generated successfully",
            data,
        });
    }
    catch (err) {
        next(err);
    }
}
