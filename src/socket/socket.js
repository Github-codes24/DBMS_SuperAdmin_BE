import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";
import { Vendor } from "../models/vendor.model.js";
import { Telecaller } from "../models/telecaller.model.js";
import { normalizeRoleName } from "../constants/platform-modules.constant.js";

let io = null;

export function initSocket(httpServer, allowedOrigins = []) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Socket CORS blocked origin: ${origin}`));
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (typeof socket.handshake.headers?.authorization === "string" &&
        socket.handshake.headers.authorization.startsWith("Bearer ")
          ? socket.handshake.headers.authorization.slice(7)
          : null);

      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const secret = process.env.JWT_ACCESS_SECRET;
      if (!secret) {
        return next(new Error("JWT_ACCESS_SECRET is not configured"));
      }

      const decoded = jwt.verify(token, secret, {
        issuer: "dbms-superadmin-api",
        audience: "dbms-superadmin",
      });

      if (typeof decoded === "string" || typeof decoded.sub !== "string") {
        return next(new Error("Invalid token payload"));
      }

      const accountType = decoded.type || "user";
      if (accountType === "vendor") {
        const vendor = await Vendor.findById(decoded.sub)
          .select("isActive status")
          .lean();
        if (!vendor || !vendor.isActive || vendor.status === "Inactive") {
          return next(new Error("Session is no longer valid"));
        }
        socket.data.userId = String(vendor._id);
        socket.data.role = "vendor";
        socket.data.platformRoleId = null;
        return next();
      }
      if (accountType === "telecaller") {
        const telecaller = await Telecaller.findById(decoded.sub)
          .select("isActive status")
          .lean();
        if (!telecaller || !telecaller.isActive || telecaller.status !== "Active") {
          return next(new Error("Session is no longer valid"));
        }
        socket.data.userId = String(telecaller._id);
        socket.data.role = "telecaller";
        socket.data.platformRoleId = null;
        return next();
      }

      const user = await User.findById(decoded.sub)
        .select("role platformRoleId isActive tokenVersion")
        .lean();

      if (!user || !user.isActive || user.tokenVersion !== (decoded.tv ?? 0)) {
        return next(new Error("Session is no longer valid"));
      }

      socket.data.userId = String(user._id);
      socket.data.role = normalizeRoleName(user.role);
      socket.data.platformRoleId = user.platformRoleId ? String(user.platformRoleId) : null;
      return next();
    } catch {
      return next(new Error("Invalid or expired socket token"));
    }
  });

  io.on("connection", (socket) => {
    const { userId, role, platformRoleId } = socket.data;
    if (userId) {
      socket.join(`user:${userId}`);
    }
    if (role) {
      socket.join(`role:${role}`);
    }
    if (platformRoleId) {
      socket.join(`roleId:${platformRoleId}`);
    }
  });

  return io;
}

export function getIO() {
  return io;
}

export function emitUserRoleUpdated(userId, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit("user:role-updated", payload);
}

export function emitUserDeactivated(userId, payload = {}) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit("user:deactivated", {
    userId: String(userId),
    ...payload,
  });
}

export function emitUserForceLogout(userId, payload = {}) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit("user:force-logout", {
    userId: String(userId),
    ...payload,
  });
}

export function syncSocketUserRooms(userId, newRole, newPlatformRoleId) {
  if (!io || !userId) return;
  const userRoom = `user:${String(userId)}`;
  const sockets = io.sockets.adapter.rooms.get(userRoom);
  if (!sockets) return;

  const normRole = normalizeRoleName(newRole);
  for (const socketId of sockets) {
    const s = io.sockets.sockets.get(socketId);
    if (!s) continue;
    for (const room of s.rooms) {
      if (room.startsWith("role:") || room.startsWith("roleId:")) {
        s.leave(room);
      }
    }
    if (normRole) s.join(`role:${normRole}`);
    if (newPlatformRoleId) s.join(`roleId:${String(newPlatformRoleId)}`);
    s.data.role = normRole;
    s.data.platformRoleId = newPlatformRoleId ? String(newPlatformRoleId) : null;
  }
}

export function emitRolePermissionsUpdated(roleId, roleName, payload) {
  if (!io) return;
  const targets = new Set();
  if (roleId) targets.add(`roleId:${String(roleId)}`);
  if (roleName) targets.add(`role:${normalizeRoleName(roleName)}`);
  for (const room of targets) {
    io.to(room).emit("role:permissions-updated", payload);
  }
}
