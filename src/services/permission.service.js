import { Permission } from "../models/permission.model.js";
export async function createPermission(input) {
    return Permission.create({
        name: input.name.trim(),
        key: input.key.trim().toLowerCase(),
        description: input.description?.trim() ?? "",
    });
}
export async function getPermissions() {
    return Permission.find().sort({ name: 1 }).lean();
}
