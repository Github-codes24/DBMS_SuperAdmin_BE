import { z } from "zod";
const objectIdRegex = /^[0-9a-fA-F]{24}$/;
// export const listUsersSchema = z.object({
//   body: z.object({}),
//   params: z.object({}),
//   query: z.object({
//     page: z.coerce.number().int().min(1).default(1),
//     limit: z.coerce.number().int().min(1).max(100).default(10),
//     search: z.string().trim().max(100).optional(),
//     role: z.enum(["superadmin", "admin", "manager", "user"]).optional(),
//     isActive: z
//       .enum(["true", "false"])
//       .transform((val) => val === "true")
//       .optional(),
//     projectId: z.string().trim().optional(),
//     sortBy: z
//       .enum(["createdAt", "name", "email", "lastLoginAt"])
//       .default("createdAt"),
//     sortOrder: z.enum(["asc", "desc"]).default("desc"),
//   }),
// });
const emptyToUndefined = (v) => (v === "" || v === null ? undefined : v);
const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
const nameRegex = /^[a-zA-Z\u00C0-\u024F\s.'-]+$/;
const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const phoneAllowedRegex = /^\+?[\d\s()-]+$/;
const nameField = z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name cannot exceed 100 characters")
    .regex(nameRegex, "Full name can only contain letters, spaces, dots, apostrophes, and hyphens")
    .refine((val) => /[a-zA-Z\u00C0-\u024F]/.test(val), "Full name must contain at least one letter");
const emailField = z
    .string()
    .trim()
    .max(254, "Email address cannot exceed 254 characters")
    .email("Enter a valid email address")
    .regex(emailRegex, "Enter a valid email address")
    .transform((email) => email.toLowerCase());
const phoneField = z
    .string()
    .trim()
    .max(20, "Phone number cannot exceed 20 characters")
    .refine((val) => {
    if (!val) return true;
    if (!phoneAllowedRegex.test(val)) return false;
    const digits = val.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
}, "Enter a valid phone number with 10 to 15 digits");
const passwordField = z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters")
    .refine((val) => /[A-Z]/.test(val) && /[a-z]/.test(val) && /\d/.test(val), "Password must contain at least one uppercase letter, one lowercase letter, and one number");
export const userRoleSchema = z.string().trim().min(1, "Role cannot be empty");
export const userRoleEnum = userRoleSchema;
const projectRolesField = z
    .array(z.object({ projectId: objectId, roleId: objectId }))
    .max(50)
    .optional();
export const listUsersSchema = z.object({
    body: z.any().optional(),
    params: z.any().optional(),
    query: z.object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(10),
        search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
        role: z.preprocess(emptyToUndefined, z.union([
            userRoleEnum,
            z.string().trim().regex(/^[0-9a-fA-F]{24}$/, "Role must be a valid role id or one of 'superadmin', 'admin', 'manager', or 'user'"),
        ]).optional()),
        isActive: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).transform((val) => val === "true").optional()),
        projectId: z.preprocess(emptyToUndefined, z.string().trim().optional()),
        sortBy: z.enum(["createdAt", "name", "email", "lastLoginAt"]).default("createdAt"),
        sortOrder: z.enum(["asc", "desc"]).default("desc"),
    }),
});
export const createUserSchema = z.object({
    body: z
        .object({
        name: nameField,
        email: emailField,
        password: passwordField,
        phoneNumber: phoneField.optional(),
        role: userRoleEnum.default("user"),
        projectRoles: projectRolesField,
        projectIds: z.array(z.string().trim()).optional(),
        isActive: z.boolean().default(true),
    })
        .strict(),
    params: z.object({}),
    query: z.object({}),
});
export const getUserSchema = z.object({
    body: z.object({}),
    params: z
        .object({
        id: z.string().regex(objectIdRegex, "Invalid user ID format"),
    })
        .strict(),
    query: z.object({}),
});
export const updateUserSchema = z.object({
    body: z
        .object({
        name: nameField.optional(),
        email: emailField.optional(),
        phoneNumber: phoneField.optional(),
        role: userRoleEnum.optional(),
        projectRoles: projectRolesField,
        projectIds: z.array(z.string().trim()).optional(),
        isActive: z.boolean().optional(),
    })
        .strict(),
    params: z
        .object({
        id: z.string().regex(objectIdRegex, "Invalid user ID format"),
    })
        .strict(),
    query: z.object({}),
});
export const updateUserStatusSchema = z.object({
    body: z
        .object({
        isActive: z.boolean({
            message: "isActive boolean is required",
        }),
    })
        .strict(),
    params: z
        .object({
        id: z.string().regex(objectIdRegex, "Invalid user ID format"),
    })
        .strict(),
    query: z.object({}),
});
export const resetPasswordSchema = z.object({
    body: z
        .object({
        password: passwordField,
        logoutAllDevices: z.boolean().optional().default(false),
    })
        .strict(),
    params: z
        .object({
        id: z.string().regex(objectIdRegex, "Invalid user ID format"),
    })
        .strict(),
    query: z.object({}),
});
export const deleteUserSchema = z.object({
    body: z.object({}),
    params: z
        .object({
        id: z.string().regex(objectIdRegex, "Invalid user ID format"),
    })
        .strict(),
    query: z.object({}),
});
