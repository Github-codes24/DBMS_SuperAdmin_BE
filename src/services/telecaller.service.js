import { Types } from "mongoose";
import { Telecaller } from "../models/telecaller.model.js";
import { User, RefreshSession } from "../models/user.model.js";
import { Vendor } from "../models/vendor.model.js";
import { AuditLog } from "../models/audit-log.model.js";
import { hashPassword } from "../utils/password.util.js";
import { getNextPrefixedId } from "../utils/id-generator.util.js";
import { audit, formatAuditEntry } from "./audit.service.js";
import { emitUserDeactivated } from "../socket/socket.js";

export class TelecallerServiceError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.name = "TelecallerServiceError";
    this.statusCode = statusCode;
    this.code = code;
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

function formatTelecaller(doc) {
  const status = doc.status || (doc.isActive ? "Active" : "Pending");
  return {
    id: doc._id.toString(),
    telecallerId: doc.telecallerId ?? doc._id.toString(),
    name: doc.name,
    mobileNumber: doc.mobileNumber ?? "",
    email: doc.email,
    vendorId: doc.vendorId ? String(doc.vendorId) : null,
    region: doc.region ?? "",
    status,
    isActive: status === "Active",
    createdById: doc.createdBy ? String(doc.createdBy) : null,
    lastLoginAt: doc.lastLoginAt ?? null,
    lastLoginIp: doc.lastLoginIp ?? null,
    lastLoginDevice: doc.lastLoginDevice ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function enrichTelecallers(formattedList) {
  if (!formattedList.length) return formattedList;
  const creatorIds = Array.from(new Set(formattedList.map((t) => t.createdById).filter(Boolean)));
  const vendorIds = Array.from(new Set(formattedList.map((t) => t.vendorId).filter(Boolean)));
  const validCreatorIds = creatorIds.filter((id) => Types.ObjectId.isValid(id));
  const validVendorIds = vendorIds.filter((id) => Types.ObjectId.isValid(id));

  const [creators, vendors] = await Promise.all([
    validCreatorIds.length ? User.find({ _id: { $in: validCreatorIds } }).select("name email").lean() : [],
    validVendorIds.length ? Vendor.find({ _id: { $in: validVendorIds } }).select("name vendorId email").lean() : [],
  ]);

  const creatorMap = new Map(creators.map((c) => [String(c._id), c.name || c.email || "Admin"]));
  const vendorMap = new Map(
    vendors.map((v) => [
      String(v._id),
      { id: String(v._id), vendorId: v.vendorId ?? String(v._id), name: v.name || v.email || "Vendor" },
    ])
  );

  return formattedList.map((t) => ({
    ...t,
    vendor: t.vendorId ? vendorMap.get(t.vendorId) ?? null : null,
    createdBy: t.createdById
      ? { id: t.createdById, name: creatorMap.get(t.createdById) ?? "Admin" }
      : null,
  }));
}

async function enrichTelecaller(formatted) {
  const [enriched] = await enrichTelecallers([formatted]);
  return enriched;
}

async function assertUniqueTelecallerContact({ email, mobileNumber, excludeId }) {
  if (email) {
    const filter = excludeId ? { email, _id: { $ne: excludeId } } : { email };
    const existing = await Telecaller.findOne(filter).select("_id").lean();
    if (existing) {
      throw new TelecallerServiceError(
        "A telecaller with this email already exists",
        409,
        "TELECALLER_ALREADY_EXISTS"
      );
    }
  }
  const trimmedPhone = typeof mobileNumber === "string" ? mobileNumber.trim() : "";
  if (trimmedPhone) {
    const digits = trimmedPhone.replace(/\D/g, "");
    const phonePattern =
      digits.length >= 10
        ? new RegExp(`^\\+?\\s*${digits.split("").join("[\\s()-]*")}$`)
        : new RegExp(`^${trimmedPhone.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
    const phoneFilter = excludeId
      ? { mobileNumber: phonePattern, _id: { $ne: excludeId } }
      : { mobileNumber: phonePattern };
    const existingPhone = await Telecaller.findOne(phoneFilter).select("_id").lean();
    if (existingPhone) {
      throw new TelecallerServiceError(
        "A telecaller with this mobile number already exists",
        409,
        "PHONE_ALREADY_EXISTS"
      );
    }
  }
}

export async function listTelecallers(query) {
  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }
  if (query.vendorId) {
    filter.vendorId = query.vendorId;
  }
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matchingVendors = await Vendor.find({
      $or: [
        { name: { $regex: escaped, $options: "i" } },
        { vendorId: { $regex: escaped, $options: "i" } },
      ],
    })
      .select("_id")
      .lean();
    const matchedVendorIds = matchingVendors.map((v) => v._id);
    filter.$or = [
      { telecallerId: { $regex: escaped, $options: "i" } },
      { name: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
      { mobileNumber: { $regex: escaped, $options: "i" } },
      { region: { $regex: escaped, $options: "i" } },
      ...(matchedVendorIds.length ? [{ vendorId: { $in: matchedVendorIds } }] : []),
    ];
  }

  const page = query.page || 1;
  const limit = query.limit || 10;
  const skip = (page - 1) * limit;
  const sortBy = query.sortBy || "createdAt";
  const sortOrder = query.sortOrder === "asc" ? 1 : -1;

  const [total, activeCount, docs] = await Promise.all([
    Telecaller.countDocuments(filter),
    Telecaller.countDocuments({ status: "Active" }),
    Telecaller.find(filter).sort({ [sortBy]: sortOrder }).skip(skip).limit(limit).lean(),
  ]);

  const telecallers = await enrichTelecallers(docs.map(formatTelecaller));
  return {
    telecallers,
    activeCount,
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

export async function getTelecallerById(id) {
  const doc = await Telecaller.findById(id).lean();
  if (!doc) {
    throw new TelecallerServiceError("Telecaller not found", 404, "TELECALLER_NOT_FOUND");
  }
  return enrichTelecaller(formatTelecaller(doc));
}

export async function getTelecallerAuditLogs(id, page = 1, limit = 25) {
  if (!Types.ObjectId.isValid(id)) {
    throw new TelecallerServiceError("Invalid telecaller ID", 400, "INVALID_ID");
  }
  const oid = new Types.ObjectId(id);
  const skip = (page - 1) * limit;
  const filter = { $or: [{ actorId: oid }, { targetId: oid }] };
  const [total, logs] = await Promise.all([
    AuditLog.countDocuments(filter),
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  const userIds = new Set();
  const telecallerIds = new Set();
  for (const l of logs) {
    if (l.actorId) userIds.add(String(l.actorId));
    if (l.targetId) {
      telecallerIds.add(String(l.targetId));
      userIds.add(String(l.targetId));
    }
  }
  const [users, telecallers] = await Promise.all([
    userIds.size ? User.find({ _id: { $in: [...userIds] } }).select("name email").lean() : [],
    telecallerIds.size ? Telecaller.find({ _id: { $in: [...telecallerIds] } }).select("name email").lean() : [],
  ]);
  const usersById = Object.fromEntries([
    ...telecallers.map((t) => [String(t._id), t]),
    ...users.map((u) => [String(u._id), u]),
  ]);

  return {
    logs: logs.map((l) => {
      const formatted = formatAuditEntry(l, { usersById });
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

export async function createTelecaller(input, currentAuth) {
  await assertUniqueTelecallerContact({
    email: input.email,
    mobileNumber: input.mobileNumber,
  });
  const vendor = await Vendor.findById(input.vendorId).select("_id name").lean();
  if (!vendor) {
    throw new TelecallerServiceError("Selected vendor not found", 404, "VENDOR_NOT_FOUND");
  }
  const rawPassword = input.password || "Telecaller@123";
  const passwordHash = await hashPassword(rawPassword);
  const telecallerId = await getNextPrefixedId("telecaller", "TLC", Telecaller, "telecallerId");
  const statusVal = input.status || "Pending";

  const created = await Telecaller.create({
    telecallerId,
    name: toProperName(input.name),
    mobileNumber: input.mobileNumber.trim(),
    email: input.email,
    vendorId: vendor._id,
    region: toProperName(input.region || ""),
    status: statusVal,
    isActive: statusVal === "Active",
    passwordHash,
    createdBy: currentAuth?.userId || null,
  });

  if (currentAuth?.userId) {
    await audit("telecaller.created", {
      actorId: currentAuth.userId,
      targetId: created._id,
      after: {
        telecallerId: created.telecallerId,
        name: created.name,
        email: created.email,
        vendorName: vendor.name,
        status: created.status,
      },
    });
  }
  return enrichTelecaller(formatTelecaller(created.toObject()));
}

export async function updateTelecaller(id, input, currentAuth) {
  const doc = await Telecaller.findById(id);
  if (!doc) {
    throw new TelecallerServiceError("Telecaller not found", 404, "TELECALLER_NOT_FOUND");
  }
  const beforeSnapshot = {
    name: doc.name,
    email: doc.email,
    mobileNumber: doc.mobileNumber,
    vendorId: doc.vendorId ? String(doc.vendorId) : null,
    region: doc.region,
    status: doc.status,
  };

  if (input.vendorId !== undefined && String(input.vendorId) !== String(doc.vendorId || "")) {
    const vendor = await Vendor.findById(input.vendorId).select("_id name").lean();
    if (!vendor) {
      throw new TelecallerServiceError("Selected vendor not found", 404, "VENDOR_NOT_FOUND");
    }
    doc.vendorId = vendor._id;
  }

  if (input.email && input.email !== doc.email) {
    await assertUniqueTelecallerContact({ email: input.email, excludeId: id });
    doc.email = input.email;
  }
  if (input.mobileNumber && input.mobileNumber !== doc.mobileNumber) {
    await assertUniqueTelecallerContact({ mobileNumber: input.mobileNumber, excludeId: id });
    doc.mobileNumber = input.mobileNumber.trim();
  }
  if (input.name !== undefined) doc.name = toProperName(input.name);
  if (input.region !== undefined) doc.region = toProperName(input.region);
  if (input.status !== undefined) {
    doc.status = input.status;
    doc.isActive = input.status === "Active";
  }

  await doc.save();

  if (!doc.isActive || doc.status !== "Active") {
    await RefreshSession.updateMany({ userId: doc._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    emitUserDeactivated(doc._id, {
      reason: "Your telecaller account has been deactivated by an administrator.",
    });
  }

  if (currentAuth?.userId) {
    await audit("telecaller.updated", {
      actorId: currentAuth.userId,
      targetId: doc._id,
      before: beforeSnapshot,
      after: {
        name: doc.name,
        email: doc.email,
        mobileNumber: doc.mobileNumber,
        region: doc.region,
        status: doc.status,
      },
    });
  }
  return enrichTelecaller(formatTelecaller(doc.toObject()));
}

export async function updateTelecallerStatus(id, body, currentAuth) {
  const doc = await Telecaller.findById(id);
  if (!doc) {
    throw new TelecallerServiceError("Telecaller not found", 404, "TELECALLER_NOT_FOUND");
  }
  const previousStatus = doc.status;
  const nextStatus =
    body.status || (body.isActive === true ? "Active" : body.isActive === false ? "Disabled" : doc.status);
  doc.status = nextStatus;
  doc.isActive = nextStatus === "Active";
  await doc.save();

  if (!doc.isActive || doc.status !== "Active") {
    await RefreshSession.updateMany({ userId: doc._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    emitUserDeactivated(doc._id, {
      reason: "Your telecaller account has been deactivated by an administrator.",
    });
  }

  if (currentAuth?.userId) {
    await audit("telecaller.status_changed", {
      actorId: currentAuth.userId,
      targetId: doc._id,
      before: { status: previousStatus },
      after: { status: doc.status },
    });
  }
  return enrichTelecaller(formatTelecaller(doc.toObject()));
}

export async function resetTelecallerPassword(id, newPassword, currentAuth) {
  const doc = await Telecaller.findById(id);
  if (!doc) {
    throw new TelecallerServiceError("Telecaller not found", 404, "TELECALLER_NOT_FOUND");
  }
  doc.passwordHash = await hashPassword(newPassword);
  await doc.save();

  if (!doc.isActive || doc.status !== "Active") {
    await RefreshSession.updateMany({ userId: doc._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    emitUserDeactivated(doc._id, {
      reason: "Your telecaller account has been deactivated by an administrator.",
    });
  }

  if (currentAuth?.userId) {
    await audit("telecaller.password_reset", {
      actorId: currentAuth.userId,
      targetId: doc._id,
    });
  }
  return enrichTelecaller(formatTelecaller(doc.toObject()));
}

export async function deleteTelecaller(id, currentAuth) {
  const doc = await Telecaller.findById(id);
  if (!doc) {
    throw new TelecallerServiceError("Telecaller not found", 404, "TELECALLER_NOT_FOUND");
  }
  const beforeSnapshot = {
    telecallerId: doc.telecallerId,
    name: doc.name,
    email: doc.email,
    mobileNumber: doc.mobileNumber,
    status: doc.status,
  };
  await Telecaller.findByIdAndDelete(id);
  await RefreshSession.deleteMany({ userId: doc._id });
  emitUserDeactivated(doc._id, {
    reason: "Your telecaller account has been deleted by an administrator.",
  });

  if (currentAuth?.userId) {
    await audit("telecaller.deleted", {
      actorId: currentAuth.userId,
      targetId: doc._id,
      before: beforeSnapshot,
    });
  }
  return {
    id: doc._id.toString(),
    deleted: true,
  };
}
