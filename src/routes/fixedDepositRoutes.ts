import express from "express";
import { authenticaionMiddleware } from "@/middlewares/authenticationMiddleware.js";
import { billingAuthorizationMiddleware } from "@/middlewares/billingAuthorizationMiddleware.js";
import { requirePermission } from "@/middlewares/permissionMiddleware.js";
import zodValidatorMiddleware from "@/middlewares/zodValidationMiddleware.js";
import {
  addTransactionSchema,
  approveFdEarlyPayoutRequestSchema,
  completeFdDocumentUploadSchema,
  createFdAccountSchema,
  createFdEarlyPayoutRequestSchema,
  createProjectTypeSchema,
  deleteProjectTypeSchema,
  deleteFdAccountSchema,
  getFdDetailSchema,
  listFdAccountsSchema,
  listFdEarlyPayoutRequestsSchema,
  listPendingFdEarlyPayoutRequestsSchema,
  listProjectTypesSchema,
  rejectFdEarlyPayoutRequestSchema,
  requestFdDocumentUploadUrlSchema,
  updateFdAccountSchema,
  updateFdStatusSchema,
  updateProjectTypeStatusSchema,
} from "@/zodValidationSchema/fixedDepositValidationSchema.js";
import {
  approveEarlyPayoutRequest,
  changeFixedDepositProjectTypeStatus,
  changeFixedDepositStatus,
  createEarlyPayoutRequest,
  createFdDocumentUploadUrl,
  createFdProjectType,
  createFixedDepositAccount,
  createFixedDepositTransaction,
  deleteFixedDepositProjectType,
  deleteFixedDepositAccount,
  getEarlyPayoutRequests,
  getFdReferrers,
  getFdProjectTypes,
  getFixedDepositDetail,
  getFixedDeposits,
  getPendingEarlyPayoutRequests,
  markFdDocumentUploaded,
  rejectEarlyPayoutRequest,
  updateFixedDepositAccount,
} from "@/controllers/fixedDepositController.js";
import type { IAuthorizedRequest } from "@/types/authType.js";

const router: express.Router = express.Router();

const auth = authenticaionMiddleware();
const billingGate = billingAuthorizationMiddleware();

router.post(
  "/project-types",
  auth,
  billingGate,
  requirePermission("create", "fixed_deposit"),
  zodValidatorMiddleware(createProjectTypeSchema),
  (req, res, next) => createFdProjectType(req as IAuthorizedRequest, res, next),
);

router.get(
  "/project-types",
  auth,
  billingGate,
  requirePermission("list", "fixed_deposit"),
  zodValidatorMiddleware(listProjectTypesSchema),
  (req, res, next) => getFdProjectTypes(req as IAuthorizedRequest, res, next),
);

router.patch(
  "/:id",
  auth,
  billingGate,
  requirePermission("create", "fixed_deposit"),
  zodValidatorMiddleware(updateFdAccountSchema),
  (req, res, next) => updateFixedDepositAccount(req as IAuthorizedRequest, res, next),
);

router.patch(
  "/project-types/:id/status",
  auth,
  billingGate,
  requirePermission("update_status", "fixed_deposit"),
  zodValidatorMiddleware(updateProjectTypeStatusSchema),
  (req, res, next) => changeFixedDepositProjectTypeStatus(req as IAuthorizedRequest, res, next),
);

router.delete(
  "/project-types/:id",
  auth,
  billingGate,
  requirePermission("remove_project_type", "fixed_deposit"),
  zodValidatorMiddleware(deleteProjectTypeSchema),
  (req, res, next) => deleteFixedDepositProjectType(req as IAuthorizedRequest, res, next),
);

router.post(
  "/",
  auth,
  billingGate,
  requirePermission("create", "fixed_deposit"),
  zodValidatorMiddleware(createFdAccountSchema),
  (req, res, next) => createFixedDepositAccount(req as IAuthorizedRequest, res, next),
);

router.get(
  "/referrers",
  auth,
  billingGate,
  requirePermission("create", "fixed_deposit"),
  (req, res, next) => getFdReferrers(req as IAuthorizedRequest, res, next),
);

router.get(
  "/early-payout-requests/pending",
  auth,
  billingGate,
  requirePermission("approve_early_payout", "fixed_deposit"),
  zodValidatorMiddleware(listPendingFdEarlyPayoutRequestsSchema),
  (req, res, next) => getPendingEarlyPayoutRequests(req as IAuthorizedRequest, res, next),
);

router.post(
  "/early-payout-requests/:requestId/approve",
  auth,
  billingGate,
  requirePermission("approve_early_payout", "fixed_deposit"),
  zodValidatorMiddleware(approveFdEarlyPayoutRequestSchema),
  (req, res, next) => approveEarlyPayoutRequest(req as IAuthorizedRequest, res, next),
);

router.post(
  "/early-payout-requests/:requestId/reject",
  auth,
  billingGate,
  requirePermission("approve_early_payout", "fixed_deposit"),
  zodValidatorMiddleware(rejectFdEarlyPayoutRequestSchema),
  (req, res, next) => rejectEarlyPayoutRequest(req as IAuthorizedRequest, res, next),
);

router.get(
  "/",
  auth,
  billingGate,
  requirePermission("list", "fixed_deposit"),
  zodValidatorMiddleware(listFdAccountsSchema),
  (req, res, next) => getFixedDeposits(req as IAuthorizedRequest, res, next),
);

router.get(
  "/:id",
  auth,
  billingGate,
  requirePermission("read", "fixed_deposit"),
  zodValidatorMiddleware(getFdDetailSchema),
  (req, res, next) => getFixedDepositDetail(req as IAuthorizedRequest, res, next),
);

router.post(
  "/:id/early-payout-requests",
  auth,
  billingGate,
  requirePermission("request_early_payout", "fixed_deposit"),
  zodValidatorMiddleware(createFdEarlyPayoutRequestSchema),
  (req, res, next) => createEarlyPayoutRequest(req as IAuthorizedRequest, res, next),
);

router.get(
  "/:id/early-payout-requests",
  auth,
  billingGate,
  requirePermission("read", "fixed_deposit"),
  zodValidatorMiddleware(listFdEarlyPayoutRequestsSchema),
  (req, res, next) => getEarlyPayoutRequests(req as IAuthorizedRequest, res, next),
);

router.post(
  "/:id/transactions",
  auth,
  billingGate,
  requirePermission("add_transaction", "fixed_deposit"),
  zodValidatorMiddleware(addTransactionSchema),
  (req, res, next) => createFixedDepositTransaction(req as IAuthorizedRequest, res, next),
);

router.patch(
  "/:id/status",
  auth,
  billingGate,
  requirePermission("update_status", "fixed_deposit"),
  zodValidatorMiddleware(updateFdStatusSchema),
  (req, res, next) => changeFixedDepositStatus(req as IAuthorizedRequest, res, next),
);

router.delete(
  "/:id",
  auth,
  billingGate,
  requirePermission("remove", "fixed_deposit"),
  zodValidatorMiddleware(deleteFdAccountSchema),
  (req, res, next) => deleteFixedDepositAccount(req as IAuthorizedRequest, res, next),
);

router.post(
  "/:id/documents/upload-url",
  auth,
  billingGate,
  requirePermission("add_transaction", "fixed_deposit"),
  zodValidatorMiddleware(requestFdDocumentUploadUrlSchema),
  (req, res, next) => createFdDocumentUploadUrl(req as IAuthorizedRequest, res, next),
);

router.post(
  "/:id/documents/:documentId/complete",
  auth,
  billingGate,
  requirePermission("add_transaction", "fixed_deposit"),
  zodValidatorMiddleware(completeFdDocumentUploadSchema),
  (req, res, next) => markFdDocumentUploaded(req as IAuthorizedRequest, res, next),
);

export default router;
