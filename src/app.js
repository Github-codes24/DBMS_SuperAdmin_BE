import express from "express";
import cors from "cors";
import helmet from "helmet";
import { requestContext } from "./middleware/request-context.middleware.js";
import { notFound } from "./middleware/not-found.middleware.js";
import { errorHandler } from "./middleware/error-handler.middleware.js";
import { apiManager } from "./utils/api-manager.util.js";
import authRoutes from "./routes/auth.route.js";
import testRoutes from "./routes/test.route.js";
import userRoutes from "./routes/user.route.js";
import vendorRoutes from "./routes/vendor.route.js";
import telecallerRoutes from "./routes/telecaller.route.js";
import permissionRoutes from "./routes/permission.route.js";
import platformRoutes from "./routes/platform.route.js";
import settingsRouter from "./routes/setting.route.js";
import reportRouter from "./routes/report.route.js";
import platformRoleRouter from "./routes/platform-role.route.js";
const app = express();
app.disable("x-powered-by");
app.use(helmet());
export const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "http://localhost:5176",
    "http://localhost:5177",
    "http://localhost:5178",
    "https://dbms-develop.netlify.app",
    "https://dbms-live.netlify.app",
    "https://dbms-superadmin.netlify.app",
    "https://dbms-superadmin-be.onrender.com",
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
];
const isAllowedOrigin = (origin) => {
    if (allowedOrigins.includes(origin)) {
        return true;
    }
    // Allow all localhost and 127.0.0.1 origins on any port for local development
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
};
app.use(cors({
    origin: (origin, callback) => {
        // Allow requests without an Origin header, such as Postman or server-to-server.
        if (!origin || isAllowedOrigin(origin)) {
            return callback(null, true);
        }
        console.warn(`[CORS] Blocked request from origin: ${origin}`);
        return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Project-Id",
        "ngrok-skip-browser-warning",
    ],
    exposedHeaders: ["X-Request-ID"],
}));
// for debugging purpose 
// app.use((req, res, next) => {
//   console.log("[REQUEST START]", {
//     requestId: res.locals.requestId,
//     method: req.method,
//     url: req.originalUrl,
//   });
//   const originalJson = res.json.bind(res);
//   res.json = ((...args: any[]) => {
//     console.trace("[RESPONSE SENT]", {
//       requestId: res.locals.requestId,
//       method: req.method,
//       url: req.originalUrl,
//     });
//     return originalJson(...args);
//   }) as typeof res.json;
//   next();
// });
app.use(requestContext);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));
app.get("/api/health", (_req, res) => {
    return apiManager.success(res, "DBMS Super Admin API is running.....", {
        service: "dbms-superadmin-api",
        timestamp: new Date().toISOString(),
    });
});
app.use("/api/auth", authRoutes);
app.use("/api/test", testRoutes);
app.use("/api/users", userRoutes);
app.use("/api/vendors", vendorRoutes);
app.use("/api/telecallers", telecallerRoutes);
app.use("/api/permissions", permissionRoutes);
app.use("/api/platform", platformRoutes);
app.use("/api/settings", settingsRouter);
app.use("/api/reports", reportRouter);
app.use("/api/platform-roles", platformRoleRouter);
// Register feature routes above these two handlers.
app.use(notFound);
app.use(errorHandler);
export default app;
