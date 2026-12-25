// import bcrypt from "bcryptjs";
// import jwt, { type SignOptions } from "jsonwebtoken";
// import { User,RefreshSession } from "../models/user.model.js";
// import { verifyPassword } from "../utils/password.util.js";
// import { errorHandler } from "../middleware/error-handler.middleware.js";
// import { generateRefreshToken,hashRefreshToken } from "../utils/password.util.js";
// export class AuthServiceError extends Error {
//   constructor(
//     message: string,
//     public readonly statusCode: number,
//     public readonly code: string,
//   ) {
//     super(message);
//     this.name = "AuthServiceError";
//   }
// }
// export interface LoginResult {
//   accessToken: string;
//   refreshToken: string;
//   tokenType: "Bearer";
//   expiresIn: string;
//   user: {
//     id: string;
//     name: string;
//     email: string;
//     role: string;
//     projectIds: string[];
//   };
// }
// export async function refreshUserTokens(refreshToken: string) {
//   const secret = process.env.JWT_REFRESH_SECRET;
//   if (!secret || secret.length < 32) {
//     throw new Error("JWT_REFRESH_SECRET is not configured correctly");
//   }
//   let userId: string;
//   // 1. Verify the refresh JWT
//   try {
//     const decoded = jwt.verify(refreshToken, secret, {
//       issuer: "dbms-superadmin-api",
//       audience: "dbms-superadmin",
//     });
//     if (
//       typeof decoded === "string" ||
//       decoded.tokenUse !== "refresh" ||
//       typeof decoded.sub !== "string"
//     ) {
//       throw new Error("Invalid refresh token");
//     }
//     userId = decoded.sub;
//   } catch {
//     throw new AuthServiceError(
//       "Invalid or expired refresh token",
//       401,
//       "INVALID_REFRESH_TOKEN",
//     );
//   }
//   // 2. Check whether the user is active
//   const user = await User.findById(userId).select(
//     "role projectIds isActive",
//   );
//   if (!user || !user.isActive) {
//     throw new AuthServiceError(
//       "Account is unavailable",
//       401,
//       "ACCOUNT_UNAVAILABLE",
//     );
//   }
//   // 3. Validate the refresh-token session in MongoDB
//   const oldTokenHash = hashRefreshToken(refreshToken);
//   const now = new Date();
//   // 4. Generate the replacement refresh token
//   const newRefreshToken = generateRefreshToken(userId);
//   const newTokenHash = hashRefreshToken(newRefreshToken);
//   const newExpiresAt = new Date(
//     now.getTime() + 7 * 24 * 60 * 60 * 1000,
//   );
//   // Atomically replace the old token hash.
//   // A reused, revoked, or expired session will not match.
//   const session = await RefreshSession.findOneAndUpdate(
//     {
//       userId: user._id,
//       tokenHash: oldTokenHash,
//       revokedAt: null,
//       expiresAt: { $gt: now },
//     },
//     {
//       $set: {
//         tokenHash: newTokenHash,
//         expiresAt: newExpiresAt,
//       },
//     },
//     { new: true },
//   );
//   if (!session) {
//     throw new AuthServiceError(
//       "Invalid, expired, or revoked refresh session",
//       401,
//       "INVALID_REFRESH_SESSION",
//     );
//   }
//   // 5. Generate a new access token
//   const accessSecret = process.env.JWT_ACCESS_SECRET;
//   if (!accessSecret || accessSecret.length < 32) {
//     throw new Error("JWT_ACCESS_SECRET is not configured correctly");
//   }
//   const expiresIn = process.env.JWT_ACCESS_EXPIRES_IN || "7d";
//   const accessToken = jwt.sign(
//     {
//       role: user.role,
//       projectIds: user.projectIds,
//     },
//     accessSecret,
//     {
//       subject: user._id.toString(),
//       expiresIn: expiresIn as SignOptions["expiresIn"],
//       issuer: "dbms-superadmin-api",
//       audience: "dbms-superadmin",
//     },
//   );
//   // 6. Return BOTH replacement tokens
//   return {
//     accessToken,
//     refreshToken: newRefreshToken,
//     tokenType: "Bearer" as const,
//     expiresIn,
//   };
// }
// export async function loginUser(
//   email: string,
//   password: string,
// ): Promise<LoginResult> {
//   const user = await User.findOne({ email }).select("+passwordHash");
//   // Use the same response for an unknown email and an incorrect password.
//   if (!user) {
//     throw new AuthServiceError(
//       "Invalid email or password",
//       401,
//       "INVALID_CREDENTIALS",
//     );
//   }
//   const passwordMatches = await verifyPassword(
//     password,
//     user.passwordHash,
//   );
//   if (!passwordMatches || !user.isActive) {
//     throw new AuthServiceError(
//       "Invalid email or password",
//       401,
//       "INVALID_CREDENTIALS",
//     );
//   }
//   const secret = process.env.JWT_ACCESS_SECRET;
//   if (!secret || secret.length < 32) {
//     throw new Error(
//       "JWT_ACCESS_SECRET must be configured with at least 32 characters",
//     );
//   }
//   const expiresIn = process.env.JWT_ACCESS_EXPIRES_IN || "7d";
//   const tokenOptions: SignOptions = {
//     subject: user._id.toString(),
//     expiresIn: expiresIn as SignOptions["expiresIn"],
//     issuer: "dbms-superadmin-api",
//     audience: "dbms-superadmin",
//   };
//   const accessToken = jwt.sign(
//     {
//       role: user.role,
//       projectIds: user.projectIds,
//     },
//     secret,
//     tokenOptions,
//   );
//     // refresh token generation
//     const refreshToken = generateRefreshToken(user._id.toString());
//     // save the  hashed refresh token to  the database
//     await RefreshSession.create({
//       userId: user._id,
//       tokenHash: hashRefreshToken(refreshToken),
//       expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//     });
//   user.lastLoginAt = new Date();
//   await user.save();
//   return {
//     accessToken,
//     refreshToken,
//     tokenType: "Bearer",
//     expiresIn,
//     user: {
//       id: user._id.toString(),
//       name: user.name,
//       email: user.email,
//       role: user.role,
//       projectIds: user.projectIds,
//     },
//   };
// }
// export async function getAdminProfile(userId: string) {
//   try {
//     const admin = await User.findById(userId).select(
//       "name email role projectIds isActive lastLoginAt createdAt",
//     );
//     if (!admin || admin.role !== "superadmin") {
//       throw new AuthServiceError(
//         "Platform Super Admin not found",
//         404,
//         "Platform Super Admin_NOT_FOUND",
//       );
//     }
//     if (!admin.isActive) {
//       throw new AuthServiceError(
//         "Account is inactive",
//         403,
//         "ACCOUNT_INACTIVE",
//       );
//     }
//     return {
//       id: admin._id.toString(),
//       name: admin.name,
//       email: admin.email,
//       role: admin.role,
//       projectIds: admin.projectIds,
//       lastLoginAt: admin.lastLoginAt,
//       createdAt: admin.createdAt,
//     };
//   } catch (error) {
//     throw error;
//   }
// }
// export async function logoutUser(
//   userId: string,
//   refreshToken: string,
// ): Promise<void> {
//   await RefreshSession.updateOne(
//     {
//       userId,
//       tokenHash: hashRefreshToken(refreshToken),
//       revokedAt: null,
//     },
//     {
//       $set: { revokedAt: new Date() },
//     },
//   );
// }
// export async function changePassword(
//   userId: string,
//   currentPassword: string,
//   newPassword: string,
// ): Promise<void> {
//   const user = await User.findById(userId).select("+passwordHash");
//   if (!user || !user.isActive) {
//     throw new AuthServiceError(
//       "Account is unavailable",
//       401,
//       "ACCOUNT_UNAVAILABLE",
//     );
//   }
//   const isValid = await bcrypt.compare(
//     currentPassword,
//     user.passwordHash,
//   );
//   if (!isValid) {
//     throw new AuthServiceError(
//       "Current password is incorrect",
//       401,
//       "INVALID_CURRENT_PASSWORD",
//     );
//   }
//   const isSamePassword = await bcrypt.compare(
//     newPassword,
//     user.passwordHash,
//   );
//   if (isSamePassword) {
//     throw new AuthServiceError(
//       "New password must differ from the current password",
//       400,
//       "SAME_PASSWORD",
//     );
//   }
//   user.passwordHash = await bcrypt.hash(newPassword, 12);
//   await user.save();
//   await RefreshSession.updateMany(
//     {
//       userId: user._id,
//       revokedAt: null,
//     },
//     {
//       $set: { revokedAt: new Date() },
//     },
//   );
// }
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User, RefreshSession } from "../models/user.model.js";
import { Vendor } from "../models/vendor.model.js";
import { Telecaller } from "../models/telecaller.model.js";
import { verifyPassword, generateRefreshToken, hashRefreshToken, } from "../utils/password.util.js";
import { resolvePermissionsForUser } from "./platform-role.service.js";
import { audit } from "./audit.service.js";
import { formatClientIp, formatUserAgent, getRequestMeta } from "../middleware/request-context.middleware.js";
export class AuthServiceError extends Error {
    statusCode;
    code;
    constructor(message, statusCode, code) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.name = "AuthServiceError";
    }
}
const ISSUER = "dbms-superadmin-api";
const AUDIENCE = "dbms-superadmin";
function getRefreshTtlMs() {
    const envVal = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
    const match = envVal.match(/^(\d+)([smhd])$/);
    if (!match)
        return 7 * 24 * 60 * 60 * 1000;
    const num = parseInt(match[1], 10);
    switch (match[2]) {
        case "s": return num * 1000;
        case "m": return num * 60 * 1000;
        case "h": return num * 60 * 60 * 1000;
        case "d": return num * 24 * 60 * 60 * 1000;
        default: return 7 * 24 * 60 * 60 * 1000;
    }
}
/** CHANGED: one place that signs access tokens. Payload is now sub + role + tv + type. */
function signAccessToken(user, accountType = "user") {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret || secret.length < 32) {
        throw new Error("JWT_ACCESS_SECRET must be configured with at least 32 characters");
    }
    const expiresIn = process.env.JWT_ACCESS_EXPIRES_IN || "7d";
    console.log("expiresIn", expiresIn);
    const token = jwt.sign({ role: user.role, tv: user.tokenVersion ?? 0, type: accountType }, // informational only: the server re-reads the user on every request
    secret, {
        subject: user._id.toString(),
        expiresIn: expiresIn,
        issuer: ISSUER,
        audience: AUDIENCE,
    });
    return { token, expiresIn };
}
/** NEW: projectIds for the response, derived from projectRoles. */
function projectIdsOf(user) {
    return (user.projectRoles ?? [])
        .filter((p) => p.isActive)
        .map((p) => p.projectId.toString());
}
export async function refreshUserTokens(refreshToken) {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret || secret.length < 32) {
        throw new Error("JWT_REFRESH_SECRET is not configured correctly");
    }
    let userId;
    try {
        const decoded = jwt.verify(refreshToken, secret, {
            issuer: ISSUER,
            audience: AUDIENCE,
        });
        if (typeof decoded === "string" ||
            decoded.tokenUse !== "refresh" ||
            typeof decoded.sub !== "string") {
            throw new Error("Invalid refresh token");
        }
        userId = decoded.sub;
    }
    catch {
        throw new AuthServiceError("Invalid or expired refresh token", 401, "INVALID_REFRESH_TOKEN");
    }
    const oldTokenHash = hashRefreshToken(refreshToken);
    const now = new Date();
    const newRefreshToken = generateRefreshToken(userId);
    const newTokenHash = hashRefreshToken(newRefreshToken);
    // Atomic rotation: a reused, revoked, or expired session will not match
    const session = await RefreshSession.findOneAndUpdate({
        userId,
        tokenHash: oldTokenHash,
        revokedAt: null,
        expiresAt: {
            $gt: now,
        },
    }, {
        $set: {
            tokenHash: newTokenHash,
            expiresAt: new Date(now.getTime() + getRefreshTtlMs()),
        },
    }, {
        new: true,
    });
    if (!session) {
        throw new AuthServiceError("Invalid, expired, or revoked refresh session", 401, "INVALID_REFRESH_SESSION");
    }
    const accountType = session.accountType || "user";
    let account = null;
    if (accountType === "vendor") {
        const vendor = await Vendor.findById(userId).select("isActive status");
        if (vendor && vendor.isActive && vendor.status !== "Inactive") {
            account = { _id: vendor._id, role: "vendor", tokenVersion: 0 };
        }
    }
    else if (accountType === "telecaller") {
        const telecaller = await Telecaller.findById(userId).select("isActive status");
        if (telecaller && telecaller.isActive && telecaller.status === "Active") {
            account = { _id: telecaller._id, role: "telecaller", tokenVersion: 0 };
        }
    }
    else {
        account = await User.findById(userId).select("role isActive tokenVersion");
        if (account && !account.isActive) {
            account = null;
        }
    }
    if (!account) {
        throw new AuthServiceError("Account is unavailable", 401, "ACCOUNT_UNAVAILABLE");
    }
    const { token: accessToken, expiresIn } = signAccessToken(account, accountType);
    return {
        accessToken,
        refreshToken: newRefreshToken,
        tokenType: "Bearer",
        expiresIn,
    };
}
export async function loginUser(email, password, meta = {}) {
    // CHANGED: normalise the email, and select projectRoles + tokenVersion
    const user = await User.findOne({
        email: email.trim().toLowerCase(),
    }).select("+passwordHash");
    if (!user || !user.passwordHash) {
        throw new AuthServiceError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
        throw new AuthServiceError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    if (!user.isActive) {
        throw new AuthServiceError("Your account is inactive. Please contact your administrator.", 403, "ACCOUNT_INACTIVE");
    }
    const now = new Date();
    const reqMeta = getRequestMeta();
    const loginIp = formatClientIp(meta.ip) || reqMeta.ip || null;
    const loginDevice = meta.device ? (formatUserAgent(meta.device) || meta.device) : (reqMeta.device || null);
    user.lastLoginAt = now;
    if (loginIp) user.lastLoginIp = loginIp;
    if (loginDevice) user.lastLoginDevice = loginDevice;
    await user.save();

    await audit("user.login", {
        actorId: user._id,
        targetId: user._id,
        ip: loginIp,
        device: loginDevice,
        after: { lastLoginAt: now },
    });

    const { token: accessToken, expiresIn } = signAccessToken(user);
    const refreshToken = generateRefreshToken(user._id.toString());
    const refreshTtlMs = meta.rememberMe ? 30 * 24 * 60 * 60 * 1000 : getRefreshTtlMs();
    await RefreshSession.create({
        userId: user._id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshTtlMs),
    });
    const permissions = await resolvePermissionsForUser(user);
    return {
        accessToken,
        refreshToken,
        tokenType: "Bearer",
        expiresIn,
        rememberMe: Boolean(meta.rememberMe),
        user: {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            role: user.role,
            platformRoleId: user.platformRoleId ? String(user.platformRoleId) : null,
            permissions,
            projectIds: projectIdsOf(user),
        },
    };
}
export async function loginVendor(email, password, meta = {}) {
    const vendor = await Vendor.findOne({
        email: email.trim().toLowerCase(),
    }).select("+passwordHash");
    if (!vendor || !vendor.passwordHash) {
        throw new AuthServiceError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    const passwordMatches = await verifyPassword(password, vendor.passwordHash);
    if (!passwordMatches) {
        throw new AuthServiceError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    if (!vendor.isActive || vendor.status === "Inactive") {
        throw new AuthServiceError("Your vendor account is inactive. Please contact your administrator.", 403, "ACCOUNT_INACTIVE");
    }
    const now = new Date();
    const reqMeta = getRequestMeta();
    const loginIp = formatClientIp(meta.ip) || reqMeta.ip || null;
    const loginDevice = meta.device ? (formatUserAgent(meta.device) || meta.device) : (reqMeta.device || null);
    vendor.lastLoginAt = now;
    if (loginIp) vendor.lastLoginIp = loginIp;
    if (loginDevice) vendor.lastLoginDevice = loginDevice;
    await vendor.save();

    await audit("vendor.login", {
        actorId: vendor._id,
        targetId: vendor._id,
        ip: loginIp,
        device: loginDevice,
        after: { lastLoginAt: now },
    });

    const { token: accessToken, expiresIn } = signAccessToken({ _id: vendor._id, role: "vendor", tokenVersion: 0 }, "vendor");
    const refreshToken = generateRefreshToken(vendor._id.toString());
    const refreshTtlMs = meta.rememberMe ? 30 * 24 * 60 * 60 * 1000 : getRefreshTtlMs();
    await RefreshSession.create({
        userId: vendor._id,
        accountType: "vendor",
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshTtlMs),
    });
    return {
        accessToken,
        refreshToken,
        tokenType: "Bearer",
        expiresIn,
        rememberMe: Boolean(meta.rememberMe),
        user: {
            id: vendor._id.toString(),
            vendorId: vendor.vendorId ?? vendor._id.toString(),
            name: vendor.name,
            email: vendor.email,
            phoneNumber: vendor.phoneNumber ?? null,
            city: vendor.city ?? "",
            state: vendor.state ?? "",
            status: vendor.status,
            role: "vendor",
            accountType: "vendor",
            permissions: ["dashboard:view"],
            projectIds: Array.isArray(vendor.projectIds) ? vendor.projectIds.map(String) : [],
        },
    };
}

export async function loginTelecaller(email, password, meta = {}) {
    const telecaller = await Telecaller.findOne({
        email: email.trim().toLowerCase(),
    }).select("+passwordHash");
    if (!telecaller || !telecaller.passwordHash) {
        throw new AuthServiceError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    const passwordMatches = await verifyPassword(password, telecaller.passwordHash);
    if (!passwordMatches) {
        throw new AuthServiceError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }
    if (!telecaller.isActive || telecaller.status !== "Active") {
        throw new AuthServiceError("Your telecaller account is inactive. Please contact your administrator.", 403, "ACCOUNT_INACTIVE");
    }
    const now = new Date();
    const reqMeta = getRequestMeta();
    const loginIp = formatClientIp(meta.ip) || reqMeta.ip || null;
    const loginDevice = meta.device ? (formatUserAgent(meta.device) || meta.device) : (reqMeta.device || null);
    telecaller.lastLoginAt = now;
    if (loginIp) telecaller.lastLoginIp = loginIp;
    if (loginDevice) telecaller.lastLoginDevice = loginDevice;
    await telecaller.save();

    await audit("telecaller.login", {
        actorId: telecaller._id,
        targetId: telecaller._id,
        ip: loginIp,
        device: loginDevice,
        after: { lastLoginAt: now },
    });

    const { token: accessToken, expiresIn } = signAccessToken({ _id: telecaller._id, role: "telecaller", tokenVersion: 0 }, "telecaller");
    const refreshToken = generateRefreshToken(telecaller._id.toString());
    const refreshTtlMs = meta.rememberMe ? 30 * 24 * 60 * 60 * 1000 : getRefreshTtlMs();
    await RefreshSession.create({
        userId: telecaller._id,
        accountType: "telecaller",
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshTtlMs),
    });
    return {
        accessToken,
        refreshToken,
        tokenType: "Bearer",
        expiresIn,
        rememberMe: Boolean(meta.rememberMe),
        user: {
            id: telecaller._id.toString(),
            telecallerId: telecaller.telecallerId ?? telecaller._id.toString(),
            name: telecaller.name,
            email: telecaller.email,
            mobileNumber: telecaller.mobileNumber ?? "",
            region: telecaller.region ?? "",
            vendorId: telecaller.vendorId ? String(telecaller.vendorId) : null,
            status: telecaller.status,
            role: "telecaller",
            accountType: "telecaller",
            permissions: ["dashboard:view"],
            projectIds: [],
        },
    };
}

export async function getMyPermissions(userId, accountType = "user") {
    if (accountType === "vendor") {
        const vendor = await Vendor.findById(userId)
            .select("vendorId name email phoneNumber city state status projectIds isActive")
            .lean();
        if (!vendor || !vendor.isActive || vendor.status === "Inactive") {
            throw new AuthServiceError("Account is unavailable", 401, "ACCOUNT_UNAVAILABLE");
        }
        return {
            user: {
                id: String(vendor._id),
                vendorId: vendor.vendorId ?? String(vendor._id),
                name: vendor.name,
                email: vendor.email,
                phoneNumber: vendor.phoneNumber ?? null,
                city: vendor.city ?? "",
                state: vendor.state ?? "",
                status: vendor.status,
                role: "vendor",
                accountType: "vendor",
                permissions: ["dashboard:view"],
                projectIds: Array.isArray(vendor.projectIds) ? vendor.projectIds.map(String) : [],
            },
        };
    }
    if (accountType === "telecaller") {
        const telecaller = await Telecaller.findById(userId)
            .select("telecallerId name email mobileNumber region vendorId status isActive")
            .lean();
        if (!telecaller || !telecaller.isActive || telecaller.status !== "Active") {
            throw new AuthServiceError("Account is unavailable", 401, "ACCOUNT_UNAVAILABLE");
        }
        return {
            user: {
                id: String(telecaller._id),
                telecallerId: telecaller.telecallerId ?? String(telecaller._id),
                name: telecaller.name,
                email: telecaller.email,
                mobileNumber: telecaller.mobileNumber ?? "",
                region: telecaller.region ?? "",
                vendorId: telecaller.vendorId ? String(telecaller.vendorId) : null,
                status: telecaller.status,
                role: "telecaller",
                accountType: "telecaller",
                permissions: ["dashboard:view"],
                projectIds: [],
            },
        };
    }
    const user = await User.findById(userId)
        .select("name email role platformRoleId projectRoles isActive lastLoginAt lastLoginIp lastLoginDevice")
        .lean();
    if (!user || !user.isActive) {
        throw new AuthServiceError("Account is unavailable", 401, "ACCOUNT_UNAVAILABLE");
    }
    const reqMeta = getRequestMeta();
    const patch = {};
    if (!user.lastLoginAt) patch.lastLoginAt = new Date();
    if (!user.lastLoginIp && reqMeta.ip) patch.lastLoginIp = reqMeta.ip;
    if (!user.lastLoginDevice && reqMeta.device) patch.lastLoginDevice = reqMeta.device;
    if (Object.keys(patch).length > 0) {
        await User.updateOne({ _id: userId }, { $set: patch });
    }
    const permissions = await resolvePermissionsForUser(user);
    return {
        user: {
            id: String(user._id),
            name: user.name,
            email: user.email,
            role: user.role,
            platformRoleId: user.platformRoleId ? String(user.platformRoleId) : null,
            permissions,
            projectIds: projectIdsOf(user),
        },
    };
}
export async function getAdminProfile(userId) {
    // CHANGED: projectRoles instead of projectIds
    const admin = await User.findById(userId).select("name email role projectRoles isActive lastLoginAt createdAt");
    if (!admin || admin.role !== "superadmin") {
        throw new AuthServiceError("Platform Super Admin not found", 404, "SUPERADMIN_NOT_FOUND");
    }
    if (!admin.isActive) {
        throw new AuthServiceError("Account is inactive", 403, "ACCOUNT_INACTIVE");
    }
    return {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        projectIds: projectIdsOf(admin),
        lastLoginAt: admin.lastLoginAt,
        createdAt: admin.createdAt,
    };
}
export async function logoutUser(userId, refreshToken) {
    await RefreshSession.updateOne({ userId, tokenHash: hashRefreshToken(refreshToken), revokedAt: null }, { $set: { revokedAt: new Date() } });
    if (userId) {
        await audit("user.logout", {
            actorId: userId,
            targetId: userId,
        });
    }
}
/** NEW: kill every refresh session of a user (used when blocking, deleting, or force-logout). */
export async function revokeAllSessions(userId) {
    await RefreshSession.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
/** NEW: SuperAdmin "log this user out everywhere": access tokens die now, refresh tokens are revoked. */
export async function logoutAll(userId) {
    await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
    await revokeAllSessions(userId);
}
export async function changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select("+passwordHash");
    if (!user || !user.isActive) {
        throw new AuthServiceError("Account is unavailable", 401, "ACCOUNT_UNAVAILABLE");
    }
    if (!user.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
        throw new AuthServiceError("Current password is incorrect", 401, "INVALID_CURRENT_PASSWORD");
    }
    if (user.passwordHash && (await bcrypt.compare(newPassword, user.passwordHash))) {
        throw new AuthServiceError("New password must differ from the current password", 400, "SAME_PASSWORD");
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.tokenVersion += 1; // NEW: existing access tokens stop working immediately
    await user.save();
    await revokeAllSessions(user._id.toString());
}
