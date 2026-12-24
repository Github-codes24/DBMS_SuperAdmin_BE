import {
  createTelecaller as createTelecallerService,
  deleteTelecaller as deleteTelecallerService,
  getTelecallerAuditLogs as getTelecallerAuditLogsService,
  getTelecallerById,
  listTelecallers,
  resetTelecallerPassword as resetTelecallerPasswordService,
  TelecallerServiceError,
  updateTelecaller as updateTelecallerService,
  updateTelecallerStatus as updateTelecallerStatusService,
} from "../services/telecaller.service.js";
import { apiManager } from "../utils/api-manager.util.js";

function handleTelecallerError(error, res, next) {
  if (error instanceof TelecallerServiceError) {
    return apiManager.failure(res, error.message, error.statusCode, error.code);
  }
  return next(error);
}

export const getTelecallers = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const result = await listTelecallers(validated.query);
    return apiManager.success(res, "Telecallers retrieved successfully", result);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};

export const getTelecaller = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const result = await getTelecallerById(validated.params.id);
    return apiManager.success(res, "Telecaller retrieved successfully", result);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};

export const getTelecallerAudit = async (req, res, next) => {
  try {
    const { id } = res.locals.validated.params;
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 25, 100);
    const result = await getTelecallerAuditLogsService(id, page, limit);
    return apiManager.success(res, "Telecaller audit logs retrieved successfully", result);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};

export const createTelecaller = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await createTelecallerService(validated.body, auth);
    return apiManager.success(res, "Telecaller created successfully", result, 201);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};

export const updateTelecaller = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await updateTelecallerService(validated.params.id, validated.body, auth);
    return apiManager.success(res, "Telecaller updated successfully", result);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};

export const updateTelecallerStatus = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await updateTelecallerStatusService(validated.params.id, validated.body, auth);
    return apiManager.success(res, "Telecaller status updated successfully", result);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};

export const resetPassword = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await resetTelecallerPasswordService(validated.params.id, validated.body.password, auth);
    return apiManager.success(res, "Telecaller password reset successfully", result);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};

export const deleteTelecaller = async (_req, res, next) => {
  try {
    const validated = res.locals.validated;
    const auth = res.locals.auth;
    const result = await deleteTelecallerService(validated.params.id, auth);
    return apiManager.success(res, "Telecaller deleted successfully", result);
  } catch (error) {
    return handleTelecallerError(error, res, next);
  }
};
