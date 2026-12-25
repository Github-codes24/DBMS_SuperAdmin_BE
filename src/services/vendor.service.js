import { Types } from "mongoose";
import { Vendor } from "../models/vendor.model.js";
import { User, RefreshSession } from "../models/user.model.js";
import { Project } from "../models/project.model.js";
import { Telecaller } from "../models/telecaller.model.js";
import { AuditLog } from "../models/audit-log.model.js";
import { hashPassword } from "../utils/password.util.js";
import { getNextPrefixedId } from "../utils/id-generator.util.js";
import { audit, formatAuditEntry } from "./audit.service.js";
import { emitUserDeactivated } from "../socket/socket.js";

export class VendorServiceError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.name = "VendorServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

function formatVendor(doc) {
  const projectIds = Array.isArray(doc.projectIds) ? doc.projectIds.map(String) : [];
  const derivedStatus = doc.status || (doc.isActive === false ? "Inactive" : "Active");
  return {
    id: doc._id.toString(),
    vendorId: doc.vendorId ?? doc._id.toString(),
    name: doc.name,
    email: doc.email,
    phoneNumber: doc.phoneNumber ?? null,
    state: doc.state ?? "",
    city: doc.city ?? "",
    pincode: doc.pincode ?? "",
    status: derivedStatus,
    verificationDate: doc.verificationDate ?? "",
    projectIds,
    isActive: derivedStatus === "Active",
    createdById: doc.createdBy ? String(doc.createdBy) : null,
    lastLoginAt: doc.lastLoginAt ?? null,
    lastLoginIp: doc.lastLoginIp ?? null,
    lastLoginDevice: doc.lastLoginDevice ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function enrichVendors(formattedList) {
  if (!formattedList.length) return formattedList;
  const projectIds = Array.from(new Set(formattedList.flatMap((v) => v.projectIds ?? []).filter(Boolean)));
  const creatorIds = Array.from(new Set(formattedList.map((v) => v.createdById).filter(Boolean)));

  const validProjectIds = projectIds.filter((id) => Types.ObjectId.isValid(id));
  const validCreatorIds = creatorIds.filter((id) => Types.ObjectId.isValid(id));

  const [projects, creators] = await Promise.all([
    validProjectIds.length ? Project.find({ _id: { $in: validProjectIds } }).select("name").lean() : [],
    validCreatorIds.length ? User.find({ _id: { $in: validCreatorIds } }).select("name email").lean() : [],
  ]);

  const projectMap = new Map(projects.map((p) => [String(p._id), p.name]));
  const creatorMap = new Map(creators.map((c) => [String(c._id), c.name || c.email || "Admin"]));

  return formattedList.map((v) => ({
    ...v,
    assignedProjects: (v.projectIds ?? []).map((pid) => ({
      id: pid,
      name: projectMap.get(pid) ?? pid,
    })),
    createdBy: v.createdById
      ? { id: v.createdById, name: creatorMap.get(v.createdById) ?? "Admin" }
      : null,
  }));
}

async function enrichVendor(formatted) {
  const [enriched] = await enrichVendors([formatted]);
  return enriched;
}

export async function listVendors(query) {
  const filter = {};
  const andConditions = [];

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }
  if (query.projectId) {
    filter.projectIds = query.projectId;
  }
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    andConditions.push({
      $or: [
        { vendorId: { $regex: escaped, $options: "i" } },
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
        { phoneNumber: { $regex: escaped, $options: "i" } },
        { state: { $regex: escaped, $options: "i" } },
        { city: { $regex: escaped, $options: "i" } },
      ],
    });
  }
  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }

  const page = query.page || 1;
  const limit = query.limit || 10;
  const skip = (page - 1) * limit;
  const sortBy = query.sortBy || "createdAt";
  const sortOrder = query.sortOrder === "asc" ? 1 : -1;

  const [total, docs] = await Promise.all([
    Vendor.countDocuments(filter),
    Vendor.find(filter)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  const formatted = await enrichVendors(docs.map(formatVendor));
  return {
    vendors: formatted,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

export async function getVendorById(id) {
  const vendor = await Vendor.findById(id).lean();
  if (!vendor) {
    throw new VendorServiceError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }
  return enrichVendor(formatVendor(vendor));
}

export async function getVendorAuditLogs(id, page = 1, limit = 25) {
  if (!Types.ObjectId.isValid(id)) {
    throw new VendorServiceError("Invalid vendor ID", 400, "INVALID_ID");
  }
  const oid = new Types.ObjectId(id);
  const skip = (page - 1) * limit;
  const filter = { $or: [{ actorId: oid }, { targetId: oid }] };
  const [total, logs] = await Promise.all([
    AuditLog.countDocuments(filter),
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  const userIds = new Set();
  const vendorIds = new Set();
  const projectIds = new Set();
  for (const l of logs) {
    if (l.actorId) userIds.add(String(l.actorId));
    if (l.targetId) {
      vendorIds.add(String(l.targetId));
      userIds.add(String(l.targetId));
    }
    if (l.projectId) projectIds.add(String(l.projectId));
  }

  const [users, vendors, projects] = await Promise.all([
    userIds.size > 0 ? User.find({ _id: { $in: [...userIds] } }).select("name email").lean() : [],
    vendorIds.size > 0 ? Vendor.find({ _id: { $in: [...vendorIds] } }).select("name email").lean() : [],
    projectIds.size > 0 ? Project.find({ _id: { $in: [...projectIds] } }).select("name").lean() : [],
  ]);

  const usersById = Object.fromEntries([
    ...vendors.map((v) => [String(v._id), v]),
    ...users.map((u) => [String(u._id), u]),
  ]);

  const lookups = {
    usersById,
    projectsById: Object.fromEntries(projects.map((p) => [String(p._id), p])),
  };

  return {
    logs: logs.map((l) => {
      const formatted = formatAuditEntry(l, lookups);
      return {
        id: String(l._id),
        event: l.event,
        action: formatted.title,
        description: formatted.description || l.description || formatted.title,
        before: l.before ?? null,
        after: l.after ?? null,
        ipAddress: l.ip ?? null,
        device: l.device ?? null,
        createdAt: l.createdAt,
      };
    }),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

async function assertUniqueVendorContact({ email, phoneNumber, excludeVendorId }) {
  if (email) {
    const vendorFilter = excludeVendorId ? { email, _id: { $ne: excludeVendorId } } : { email };
    const existingVendor = await Vendor.findOne(vendorFilter).select("_id").lean();
    if (existingVendor) {
      throw new VendorServiceError("A vendor with this email already exists", 409, "VENDOR_ALREADY_EXISTS");
    }
  }
  const trimmedPhone = typeof phoneNumber === "string" ? phoneNumber.trim() : "";
  if (trimmedPhone) {
    const digits = trimmedPhone.replace(/\D/g, "");
    const phonePattern =
      digits.length >= 10
        ? new RegExp(`^\\+?\\s*${digits.split("").join("[\\s()-]*")}$`)
        : new RegExp(`^${trimmedPhone.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
    const phoneVendorFilter = excludeVendorId
      ? { phoneNumber: phonePattern, _id: { $ne: excludeVendorId } }
      : { phoneNumber: phonePattern };
    const existingPhoneVendor = await Vendor.findOne(phoneVendorFilter).select("_id").lean();
    if (existingPhoneVendor) {
      throw new VendorServiceError("A vendor with this phone number already exists", 409, "PHONE_ALREADY_EXISTS");
    }
  }
}

function toProperName(val) {
  return String(val || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export async function createVendor(input, currentAuth) {
  await assertUniqueVendorContact({ email: input.email, phoneNumber: input.phoneNumber });
  const passwordHash = await hashPassword(input.password);
  const vendorId = await getNextPrefixedId("vendor", "VND", Vendor, "vendorId");
  const activeVal = input.isActive ?? true;
  const statusVal = input.status ?? (activeVal ? "Active" : "Inactive");
  const newVendor = await Vendor.create({
    vendorId,
    name: toProperName(input.name),
    email: input.email,
    passwordHash,
    phoneNumber: input.phoneNumber ?? null,
    state: input.state ?? "",
    city: input.city ?? "",
    pincode: input.pincode ?? "",
    status: statusVal,
    verificationDate: input.verificationDate ?? "",
    projectIds: input.projectIds ?? [],
    isActive: statusVal === "Active",
    createdBy: currentAuth?.userId || null,
  });

  if (currentAuth?.userId) {
    await audit("vendor.created", {
      actorId: currentAuth.userId,
      targetId: newVendor._id,
      after: {
        name: newVendor.name,
        email: newVendor.email,
        isActive: newVendor.isActive,
      },
    });
  }
  return enrichVendor(formatVendor(newVendor.toObject()));
}

export async function updateVendor(id, input, currentAuth) {
  const vendor = await Vendor.findById(id);
  if (!vendor) {
    throw new VendorServiceError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }
  const beforeSnapshot = {
    name: vendor.name,
    email: vendor.email,
    phoneNumber: vendor.phoneNumber ?? null,
    isActive: vendor.isActive,
  };

  if (input.email && input.email !== vendor.email) {
    await assertUniqueVendorContact({ email: input.email, excludeVendorId: id });
    vendor.email = input.email;
  }
  if (input.name !== undefined) vendor.name = toProperName(input.name);
  if (input.phoneNumber !== undefined) {
    if (input.phoneNumber && input.phoneNumber !== vendor.phoneNumber) {
      await assertUniqueVendorContact({ phoneNumber: input.phoneNumber, excludeVendorId: id });
    }
    vendor.phoneNumber = input.phoneNumber;
  }
  if (input.state !== undefined) vendor.state = input.state;
  if (input.city !== undefined) vendor.city = input.city;
  if (input.pincode !== undefined) vendor.pincode = input.pincode;
  if (input.verificationDate !== undefined) vendor.verificationDate = input.verificationDate;
  if (input.status !== undefined) {
    vendor.status = input.status;
    vendor.isActive = input.status === "Active";
  } else if (input.isActive !== undefined) {
    vendor.isActive = input.isActive;
    vendor.status = input.isActive ? "Active" : "Inactive";
  }
  if (input.projectIds !== undefined) vendor.projectIds = input.projectIds;

  await vendor.save();

  if (!vendor.isActive || vendor.status === "Inactive") {
    await RefreshSession.updateMany({ userId: vendor._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    emitUserDeactivated(vendor._id, {
      reason: "Your vendor account has been deactivated by an administrator.",
    });
  }

  if (currentAuth?.userId) {
    await audit("vendor.updated", {
      actorId: currentAuth.userId,
      targetId: vendor._id,
      before: beforeSnapshot,
      after: {
        name: vendor.name,
        email: vendor.email,
        phoneNumber: vendor.phoneNumber ?? null,
        isActive: vendor.isActive,
      },
    });
  }
  return enrichVendor(formatVendor(vendor.toObject()));
}

export async function updateVendorStatus(id, isActive, currentAuth) {
  const vendor = await Vendor.findById(id);
  if (!vendor) {
    throw new VendorServiceError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }
  const previousStatus = vendor.isActive;
  vendor.isActive = isActive;
  vendor.status = isActive ? "Active" : "Inactive";
  await vendor.save();

  if (!vendor.isActive) {
    await RefreshSession.updateMany({ userId: vendor._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    emitUserDeactivated(vendor._id, {
      reason: "Your vendor account has been deactivated by an administrator.",
    });
  }

  if (currentAuth?.userId) {
    await audit("vendor.status_changed", {
      actorId: currentAuth.userId,
      targetId: vendor._id,
      before: { isActive: previousStatus },
      after: { isActive: vendor.isActive },
    });
  }
  return enrichVendor(formatVendor(vendor.toObject()));
}

export async function resetVendorPassword(id, newPassword, currentAuth) {
  const vendor = await Vendor.findById(id);
  if (!vendor) {
    throw new VendorServiceError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }
  vendor.passwordHash = await hashPassword(newPassword);
  await vendor.save();

  if (currentAuth?.userId) {
    await audit("vendor.password_reset", {
      actorId: currentAuth.userId,
      targetId: vendor._id,
    });
  }
  return enrichVendor(formatVendor(vendor.toObject()));
}

export async function deleteVendor(id, currentAuth) {
  const vendor = await Vendor.findById(id);
  if (!vendor) {
    throw new VendorServiceError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  }
  const assignedTelecallersCount = await Telecaller.countDocuments({ vendorId: id });
  if (assignedTelecallersCount > 0) {
    throw new VendorServiceError(
      `Cannot delete vendor because ${assignedTelecallersCount} telecaller(s) are assigned to it. Reassign or delete those telecallers first.`,
      409,
      "VENDOR_HAS_TELECALLERS"
    );
  }
  const beforeSnapshot = {
    name: vendor.name,
    email: vendor.email,
    phoneNumber: vendor.phoneNumber ?? null,
    isActive: vendor.isActive,
  };
  await Vendor.findByIdAndDelete(id);
  await RefreshSession.deleteMany({ userId: vendor._id });
  emitUserDeactivated(vendor._id, {
    reason: "Your vendor account has been deleted by an administrator.",
  });

  if (currentAuth?.userId) {
    await audit("vendor.deleted", {
      actorId: currentAuth.userId,
      targetId: vendor._id,
      before: beforeSnapshot,
    });
  }
  return {
    id: vendor._id.toString(),
    deleted: true,
  };
}
