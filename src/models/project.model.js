import mongoose, { Schema } from "mongoose";
const panelLinkSchema = new Schema({
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
}, { _id: false });
const projectSchema = new Schema({
    projectId: { type: String, required: true, unique: true, trim: true },
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 100,
    },
    description: { type: String, trim: true, default: "" },
    type: { type: String, enum: ["platform", "tenant"], default: "tenant" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: false },
    panelLinks: { type: [panelLinkSchema], default: [] },
}, { timestamps: true, collection: "projects" });
export const Project = mongoose.model("Project", projectSchema);
