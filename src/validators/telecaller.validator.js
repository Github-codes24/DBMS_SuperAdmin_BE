import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const emptyToUndefined = (v) => (v === "" || v === null ? undefined : v);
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

const mobileField = z
  .string()
  .trim()
  .min(10, "Mobile number must be at least 10 digits")
  .max(20, "Mobile number cannot exceed 20 characters")
  .refine((val) => {
    if (!phoneAllowedRegex.test(val)) return false;
    const digits = val.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }, "Enter a valid mobile number with 10 to 15 digits");

const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password cannot exceed 128 characters")
  .refine(
    (val) => /[A-Z]/.test(val) && /[a-z]/.test(val) && /\d/.test(val),
    "Password must contain at least one uppercase letter, one lowercase letter, and one number"
  );

const statusField = z.enum(["Active", "Pending", "Disabled"]);
const vendorIdField = z.string().regex(objectIdRegex, "Please select a valid vendor");

export const listTelecallersSchema = z.object({
  body: z.any().optional(),
  params: z.any().optional(),
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
    status: z.preprocess(emptyToUndefined, statusField.optional()),
    vendorId: z.preprocess(emptyToUndefined, vendorIdField.optional()),
    sortBy: z.enum(["createdAt", "name", "email", "lastLoginAt"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});

export const createTelecallerSchema = z.object({
  body: z
    .object({
      telecallerId: z.preprocess(emptyToUndefined, z.string().trim().max(30).optional()),
      name: nameField,
      mobileNumber: mobileField,
      email: emailField,
      vendorId: vendorIdField,
      region: z.string().trim().max(100).optional().default(""),
      status: statusField.optional().default("Pending"),
      password: z.preprocess(emptyToUndefined, passwordField.optional()),
    })
    .strict(),
  params: z.object({}),
  query: z.object({}),
});

export const getTelecallerSchema = z.object({
  body: z.object({}),
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid telecaller ID format"),
  }).strict(),
  query: z.object({}),
});

export const updateTelecallerSchema = z.object({
  body: z
    .object({
      name: nameField.optional(),
      mobileNumber: mobileField.optional(),
      email: emailField.optional(),
      vendorId: vendorIdField.optional(),
      region: z.string().trim().max(100).optional(),
      status: statusField.optional(),
    })
    .strict(),
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid telecaller ID format"),
  }).strict(),
  query: z.object({}),
});

export const updateTelecallerStatusSchema = z.object({
  body: z.object({
    status: statusField.optional(),
    isActive: z.boolean().optional(),
  }).strict(),
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid telecaller ID format"),
  }).strict(),
  query: z.object({}),
});

export const resetTelecallerPasswordSchema = z.object({
  body: z.object({
    password: passwordField,
  }).strict(),
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid telecaller ID format"),
  }).strict(),
  query: z.object({}),
});

export const deleteTelecallerSchema = z.object({
  body: z.object({}),
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid telecaller ID format"),
  }).strict(),
  query: z.object({}),
});
