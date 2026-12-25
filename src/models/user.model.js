import mongoose, { Schema } from "mongoose";
// const userSchema = new Schema(
//   {
//     name: {
//       type: String,
//       required: true,
//       trim: true,
//       minlength: 2,
//       maxlength: 100,
//     },
//     email: {
//       type: String,
//       required: true,
//       lowercase: true,
//       trim: true,
//       unique: true,
//       index: true,
//     },
//     passwordHash: {
//       type: String,
//       required: true,
//       select: false,
//     },
//     role: {
//       type: String,
//       enum: ["superadmin", "admin", "manager", "user"],
//       default: "user",
//       required: true,
//     },
//     projectIds: {
//       type: [String],
//       default: [],
//     },
//     projectRoles: [
//       {
//         projectId: { type: String, required: true },
//         roleId: { type: Schema.Types.ObjectId, ref: "Role", required: true },
//       },
//     ],
//     isActive: {
//       type: Boolean,
//       default: true,
//     },
//     lastLoginAt: {
//       type: Date,
//       default: null,
//     },
//   },
//   {
//     timestamps: true,
//     collection: "users",
//   },
// );
const userSchema = new Schema({
    userId: {
        type: String,
        unique: true,
        sparse: true,
        trim: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 100
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        unique: true,
        index: true
    },
    passwordHash: { type: String, required: false, select: false },
    phone: { type: String, trim: true, default: "" },
    phoneNumber: { type: String, trim: true, default: null },
    username: { type: String, trim: true, default: "" },
    role: {
        type: String,
        default: "user",
        required: true,
        trim: true,
    },
    platformRoleId: {
        type: Schema.Types.ObjectId,
        ref: "PlatformRole",
        default: null,
        index: true,
    },
    projectIds: {
        type: [String],
        default: [],
    },
    projectRoles: [
        {
            _id: false,
            projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
            roleId: { type: Schema.Types.ObjectId, ref: "Role", required: false },
            isActive: { type: Boolean, default: true },
            assignedBy: { type: Schema.Types.ObjectId, ref: "User" },
        },
    ],
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    lastLoginAt: { type: Date, default: null },
    lastLoginIp: { type: String, default: null },
    lastLoginDevice: { type: String, default: null },
    tokenVersion: { type: Number, default: 0 },
}, { timestamps: true, collection: "users" });
userSchema.index({ "projectRoles.projectId": 1, "projectRoles.roleId": 1 });
export const User = mongoose.model("User", userSchema);
const refreshSessionSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
    },
    accountType: {
        type: String,
        enum: ["user", "vendor", "telecaller"],
        default: "user",
    },
    tokenHash: {
        type: String,
        required: true,
        unique: true,
    },
    expiresAt: {
        type: Date,
        required: true,
    },
    revokedAt: {
        type: Date,
        default: null,
    },
}, {
    timestamps: true,
    collection: "refreshSessions",
});
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RefreshSession = mongoose.model("RefreshSession", refreshSessionSchema);
