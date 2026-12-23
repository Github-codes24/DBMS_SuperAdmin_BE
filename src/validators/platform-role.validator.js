import { z } from "zod";
import { ALL_PLATFORM_PERMISSIONS } from "../constants/platform-modules.constant.js";

const validPermissionSet = new Set(ALL_PLATFORM_PERMISSIONS);

const permissionsArraySchema = z
  .array(z.string().trim())
  .transform((arr) => Array.from(new Set(arr.filter((p) => validPermissionSet.has(p)))));

export const listPlatformRolesQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(["all", "active", "inactive"]).optional().default("all"),
  activeOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((v) => v === true || v === "true"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(200).optional().default(10),
});

export const createPlatformRoleSchema = z.object({
  name: z
    .string({ required_error: "Role name is required" })
    .trim()
    .min(2, "Role name must be at least 2 characters")
    .max(60, "Role name cannot exceed 60 characters"),
  description: z.string().trim().max(250).optional().default(""),
  permissions: permissionsArraySchema.optional().default([]),
  isActive: z.boolean().optional().default(true),
});

export const updatePlatformRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters")
    .max(60, "Role name cannot exceed 60 characters")
    .optional(),
  description: z.string().trim().max(250).optional(),
  permissions: permissionsArraySchema.optional(),
  isActive: z.boolean().optional(),
});

export const togglePlatformRoleStatusSchema = z.object({
  isActive: z.boolean({ required_error: "isActive is required" }),
});
