import {
  createVendor as createVendorService,
  deleteVendor as deleteVendorService,
  getVendorAuditLogs as getVendorAuditLogsService,
  getVendorById,
  listVendors,
  resetVendorPassword as resetVendorPasswordService,
  updateVendor as updateVendorService,
  updateVendorStatus as updateVendorStatusService,
  VendorServiceError,
} from "../services/vendor.service.js";
import { apiManager } from "../utils/api-manager.util.js";

function handleVendorError(error, res, next) {
  if (error instanceof VendorServiceError) {
    return apiManager.failure(res, error.message, error.statusCode, error.code);
  }
  return next(error);
}

export const getVendors = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const result = await listVendors(validated.query);
    return apiManager.success(res, "Vendors retrieved successfully", result);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};

export const getVendor = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const result = await getVendorById(validated.params.id);
    return apiManager.success(res, "Vendor retrieved successfully", result);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};

export const getVendorAudit = async (req, res, next) => {
  try {
    const { id } = res.locals.validated.params;
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 25, 100);
    const result = await getVendorAuditLogsService(id, page, limit);
    return apiManager.success(res, "Vendor audit logs retrieved successfully", result);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};

export const createVendor = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await createVendorService(validated.body, auth);
    return apiManager.success(res, "Vendor created successfully", result, 201);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};

export const updateVendor = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await updateVendorService(validated.params.id, validated.body, auth);
    return apiManager.success(res, "Vendor updated successfully", result);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};

export const updateVendorStatus = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await updateVendorStatusService(validated.params.id, validated.body.isActive, auth);
    return apiManager.success(res, "Vendor status updated successfully", result);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};

export const resetPassword = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await resetVendorPasswordService(validated.params.id, validated.body.password, auth);
    return apiManager.success(res, "Vendor password reset successfully", result);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};

export const deleteVendor = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await deleteVendorService(validated.params.id, auth);
    return apiManager.success(res, "Vendor deleted successfully", result);
  } catch (error) {
    return handleVendorError(error, res, next);
  }
};
