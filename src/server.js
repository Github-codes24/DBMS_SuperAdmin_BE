import "dotenv/config";
import http from "node:http";
import dns from "node:dns";
import mongoose from "mongoose";
import app, { allowedOrigins } from "./app.js";
import { initSocket } from "./socket/socket.js";
import { ensureSuperAdminRole } from "./services/platform-role.service.js";
// Fix for Node.js querySrv ETIMEOUT on networks where the default ISP DNS blocks/times out SRV queries
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const PORT = Number(process.env.PORT) || 3007;
const MONGODB_URI = process.env.MONGODB_URI;
mongoose.connection.on("connected", () => {
    console.log("MongoDB connected successfully");
});
mongoose.connection.on("reconnected", () => {
    console.log("MongoDB reconnected successfully");
});
mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected");
});
mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
});

async function startServer() {
    if (!MONGODB_URI) {
        throw new Error("MONGODB_URI is not configured in .env");
    }
    try {
        await mongoose.connect(MONGODB_URI);
        await ensureSuperAdminRole();
    } catch (err) {
        console.error("MongoDB disconnected / failed to connect:", err.message);
        throw err;
    }
    const httpServer = http.createServer(app);
    initSocket(httpServer, allowedOrigins);
    const server = httpServer.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
        console.log(`Health check: http://localhost:${PORT}/api/health`);
    });
    const shutdown = async () => {
        console.log("Shutting down server...");
        server.close(async () => {
            await mongoose.disconnect();
            process.exit(0);
        });
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}
startServer().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
});
