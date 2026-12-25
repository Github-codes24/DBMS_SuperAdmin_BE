// import type { RequestHandler } from "express";
// import jwt, { type JwtPayload } from "jsonwebtoken";
// import { apiManager } from "../utils/api-manager.util.js";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";
import { Vendor } from "../models/vendor.model.js";
import { Telecaller } from "../models/telecaller.model.js";
import { httpError } from "../utils/http-error.util.js";
export const authenticate = async (req, _res, next) => {
    try {
        const header = req.headers.authorization;
        if (!header?.startsWith("Bearer "))
            throw httpError(401, "UNAUTHORIZED", "Missing access token");
        const secret = process.env.JWT_ACCESS_SECRET;
        if (!secret)
            throw new Error("JWT_ACCESS_SECRET is not configured");
        let payload;
        try {
            const decoded = jwt.verify(header.slice(7), secret, { issuer: "dbms-superadmin-api",
                audience: "dbms-superadmin" });
            if (typeof decoded === "string" || typeof decoded.sub !== "string")
                throw new Error("bad payload");
            payload = decoded;
        }
        catch {
            throw httpError(401, "INVALID_TOKEN", "Invalid or expired access token");
        }
        const accountType = payload.type || "user";
        if (accountType === "vendor") {
            const vendor = await Vendor.findById(payload.sub).select("name email isActive status projectIds vendorId");
            if (!vendor || !vendor.isActive || vendor.status === "Inactive") {
                throw httpError(401, "SESSION_REVOKED", "Session is no longer valid");
            }
            req.user = { ...vendor.toObject(), role: "vendor", accountType: "vendor" };
            _res.locals.auth = {
                userId: String(vendor._id),
                role: "vendor",
                accountType: "vendor",
                projectIds: Array.isArray(vendor.projectIds) ? vendor.projectIds.map(String) : [],
            };
            return next();
        }
        if (accountType === "telecaller") {
            const telecaller = await Telecaller.findById(payload.sub).select("name email isActive status telecallerId vendorId region");
            if (!telecaller || !telecaller.isActive || telecaller.status !== "Active") {
                throw httpError(401, "SESSION_REVOKED", "Session is no longer valid");
            }
            req.user = { ...telecaller.toObject(), role: "telecaller", accountType: "telecaller" };
            _res.locals.auth = {
                userId: String(telecaller._id),
                role: "telecaller",
                accountType: "telecaller",
                projectIds: [],
            };
            return next();
        }
        // Read the user from the DB on EVERY request. This is what makes revocation instant.
        const user = await User.findById(payload.sub).select("name email role isActive tokenVersion projectRoles");
        if (!user || !user.isActive || user.tokenVersion !== (payload.tv ?? 0)) {
            throw httpError(401, "SESSION_REVOKED", "Session is no longer valid");
        }
        req.user = user;
        // Compatibility with older middleware that reads res.locals.auth
        _res.locals.auth = {
            userId: String(user._id),
            role: user.role,
            accountType: "user",
            projectIds: user.projectRoles.filter((p) => p.isActive).map((p) => String(p.projectId)),
        };
        next();
    }
    catch (e) {
        next(e);
    }
};
