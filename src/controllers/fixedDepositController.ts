import prisma from "@/config/prisma.js";
import {
  addTransaction,
  assertMembership,
  completeFdDocumentUpload,
  createFdAccount,
  createProjectType,
  getFdDetail,
  listFdReferrerMembers,
  listFdAccounts,
  listProjectTypes,
  requestFdDocumentUpload,
  softDeleteProjectType,
  softDeleteFdAccount,
  updateFdAccount,
  updateFdAccountStatus,
  updateProjectTypeStatus,
} from "@/services/fixedDepositService.js";
import {
  approveFdEarlyPayoutRequest,
  createFdEarlyPayoutRequest,
  listFdEarlyPayoutRequests,
  listPendingFdEarlyPayoutRequests,
  rejectFdEarlyPayoutRequest,
} from "@/services/fdEarlyPayoutService.js";
import type { Prisma, ServiceStatus } from "@/generated/prisma/client.js";
import type { IAuthorizedRequest } from "@/types/authType.js";
import type { NextFunction, Response } from "express";
import createHttpError from "http-errors";
import type { CreateProjectTypeBody } from "@/zodValidationSchema/fixedDepositValidationSchema.js";

const getRequiredParam = (value: string | string[] | undefined, field: string) => {
  if (!value || Array.isArray(value)) {
    throw createHttpError(400, `${field} is required`);
  }
  return value;
};

const ensureHasPermission = async (
  actor: { roleId: string; societyId: string },
  permission: string,
  message = "Permission denied",
) => {
  const role = await prisma.societyRole.findFirst({
    where: { id: actor.roleId, societyId: actor.societyId },
    select: { permissions: true },
  });
  if (!role?.permissions.includes(permission)) {
    throw createHttpError(403, message);
  }
};

export const createFdProjectType = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const projectType = await createProjectType(actor, req.body as CreateProjectTypeBody);
    res.status(201).json(projectType);
  } catch (error) {
    next(error);
  }
};

export const getFdProjectTypes = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const includeDeleted =
      String((req.query.includeDeleted as string | undefined) ?? "false").toLowerCase() === "true";
    const projectTypes = await listProjectTypes(actor.societyId, includeDeleted);
    res.json({ projectTypes });
  } catch (error) {
    next(error);
  }
};

export const createFixedDepositAccount = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const fd = await createFdAccount(actor, req.body as never);
    res.status(201).json(fd);
  } catch (error) {
    next(error);
  }
};

export const getFixedDeposits = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const sortBy = typeof req.query.sortBy === "string" ? req.query.sortBy : undefined;
    const sortOrder = typeof req.query.sortOrder === "string" ? req.query.sortOrder : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const includeDeleted =
      String((req.query.includeDeleted as string | undefined) ?? "false").toLowerCase() === "true";
    const sorting: {
      sortBy?:
        | "id"
        | "customer_name"
        | "phone"
        | "plan"
        | "principal_amount"
        | "maturity_amount"
        | "start_date"
        | "maturity_date"
        | "status";
      sortOrder?: "asc" | "desc";
    } = {};
    if (sortBy) {
      sorting.sortBy = sortBy as
        | "id"
        | "customer_name"
        | "phone"
        | "plan"
        | "principal_amount"
        | "maturity_amount"
        | "start_date"
        | "maturity_date"
        | "status";
    }
    if (sortOrder) {
      sorting.sortOrder = sortOrder as "asc" | "desc";
    }
    const fixedDeposits = await listFdAccounts(actor.societyId, sorting, includeDeleted, search);
    res.json({ fixedDeposits });
  } catch (error) {
    next(error);
  }
};

export const getFixedDepositDetail = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const fixedDeposit = await getFdDetail(id, actor.societyId);
    res.json(fixedDeposit);
  } catch (error) {
    next(error);
  }
};

export const updateFixedDepositAccount = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    res.json(await updateFdAccount(actor, id, req.body as never));
  } catch (error) {
    next(error);
  }
};

export const createFixedDepositTransaction = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const transaction = await addTransaction(actor, id, req.body as never);
    res.status(201).json(transaction);
  } catch (error) {
    next(error);
  }
};

export const getFdReferrers = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const members = await listFdReferrerMembers(actor.societyId);
    res.json({ members });
  } catch (error) {
    next(error);
  }
};

export const createFdDocumentUploadUrl = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const response = await requestFdDocumentUpload(actor, id, req.body as never);
    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
};

export const markFdDocumentUploaded = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const documentId = getRequiredParam(req.params.documentId, "documentId");
    res.json(await completeFdDocumentUpload(actor, id, documentId));
  } catch (error) {
    next(error);
  }
};

export const changeFixedDepositStatus = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const { status } = req.body as { status: ServiceStatus };

    const updateStatusFn: (
      actor: Prisma.MembershipModel,
      fixDepositId: string,
      status: ServiceStatus,
    ) => Promise<unknown> = updateFdAccountStatus;
    res.json(await updateStatusFn(actor, id, status));
  } catch (error) {
    next(error);
  }
};

export const changeFixedDepositProjectTypeStatus = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const { status } = req.body as { status: "ACTIVE" | "SUSPENDED" };

    res.json(await updateProjectTypeStatus(actor, id, status));
  } catch (error) {
    next(error);
  }
};

export const deleteFixedDepositAccount = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");

    await softDeleteFdAccount(actor, id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

export const deleteFixedDepositProjectType = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");

    await softDeleteProjectType(actor, id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

export const createEarlyPayoutRequest = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const body = req.body as {
      amount: number;
      ttlDays?: number;
      expiresAt?: Date;
      recalculatePrincipalAndMaturity?: boolean;
      reason?: string;
      submitForApproverReview?: boolean;
    };

    let autoApprove = false;
    try {
      await ensureHasPermission(
        actor,
        "fixed_deposit.approve_early_payout",
        "You do not have permission to approve FD early payout requests",
      );
      autoApprove = body.submitForApproverReview !== true;
    } catch {
      autoApprove = false;
    }

    const request = await createFdEarlyPayoutRequest(actor, id, {
      amount: body.amount,
      ...(body.ttlDays !== undefined ? { ttlDays: body.ttlDays } : {}),
      ...(body.expiresAt !== undefined ? { expiresAt: body.expiresAt } : {}),
      ...(body.recalculatePrincipalAndMaturity !== undefined
        ? { recalculatePrincipalAndMaturity: body.recalculatePrincipalAndMaturity }
        : {}),
      ...(body.reason !== undefined ? { reason: body.reason } : {}),
      autoApprove,
    });
    res.status(201).json(request);
  } catch (error) {
    next(error);
  }
};

export const getEarlyPayoutRequests = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const id = getRequiredParam(req.params.id, "id");
    const requests = await listFdEarlyPayoutRequests(actor, id);
    res.json({ requests });
  } catch (error) {
    next(error);
  }
};

export const getPendingEarlyPayoutRequests = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const requests = await listPendingFdEarlyPayoutRequests(actor);
    res.json({ requests });
  } catch (error) {
    next(error);
  }
};

export const approveEarlyPayoutRequest = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const requestId = getRequiredParam(req.params.requestId, "requestId");
    const body = (req.body ?? {}) as { recalculatePrincipalAndMaturity?: boolean };
    const request = await approveFdEarlyPayoutRequest(actor, requestId, {
      ...(body.recalculatePrincipalAndMaturity !== undefined
        ? { recalculatePrincipalAndMaturity: body.recalculatePrincipalAndMaturity }
        : {}),
    });
    res.json(request);
  } catch (error) {
    next(error);
  }
};

export const rejectEarlyPayoutRequest = async (
  req: IAuthorizedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const actor = assertMembership(req);
    const requestId = getRequiredParam(req.params.requestId, "requestId");
    const request = await rejectFdEarlyPayoutRequest(
      actor,
      requestId,
      (req.body as { rejectionReason?: string }).rejectionReason,
    );
    res.json(request);
  } catch (error) {
    next(error);
  }
};
