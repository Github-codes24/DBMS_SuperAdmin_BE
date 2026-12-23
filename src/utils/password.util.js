import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto";
const SALT_ROUNDS = 12;
export async function hashPassword(password) {
    return bcrypt.hash(password, SALT_ROUNDS);
}
export async function verifyPassword(password, passwordHash) {
    return bcrypt.compare(password, passwordHash);
}
// generate refresh tokens 
export function generateRefreshToken(userId) {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret || secret.length < 32) {
        throw new Error("JWT_REFRESH_SECRET must be configured with at least 32 characters");
    }
    const refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
    return jwt.sign({ tokenUse: "refresh" }, secret, {
        subject: userId,
        expiresIn: refreshExpiresIn,
        issuer: "dbms-superadmin-api",
        audience: "dbms-superadmin",
    });
}
// create hash 
export function hashRefreshToken(token) {
    return createHash("sha256")
        .update(token)
        .digest("hex");
}
