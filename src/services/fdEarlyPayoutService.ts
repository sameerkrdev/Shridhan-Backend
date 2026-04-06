import prisma from "@/config/prisma.js";
import env from "@/config/dotenv.js";
import {
  ActivityActionType,
  ActivityEntityType,
  FdEarlyPayoutInvalidationReason,
  FdEarlyPayoutRequestStatus,
  Prisma,
  ServiceStatus,
  TransactionType,
} from "@/generated/prisma/client.js";
import createHttpError from "http-errors";
import { logActivity } from "@/services/activityService.js";
import { pushFdEarlyPayoutNotificationsToFirestore } from "@/services/firebaseNotificationService.js";
import { sendFdEarlyPayoutEmail } from "@/services/emailService.js";
import { formatDateTimeIndia } from "@/utils/dateDisplay.js";

async function membershipDisplayName(membershipId: string): Promise<string> {
  const m = await prisma.membership.findUnique({
    where: { id: membershipId },
    include: { user: { select: { name: true, phone: true } } },
  });
  return m?.user?.name?.trim() ?? m?.user?.phone?.trim() ?? "Unknown member";
}

export interface CreateFdEarlyPayoutRequestInput {
  amount: number;
  ttlDays?: number;
  /** Deadline for approvers to accept or reject (notification / approval window only; does not limit posting the payout after approval). */
  expiresAt?: Date;
  recalculatePrincipalAndMaturity?: boolean;
  reason?: string;
  /** Set by controller from role + submitForApproverReview; not trusted from raw client body. */
  autoApprove?: boolean;
}

function resolveExpiresAt(input: CreateFdEarlyPayoutRequestInput): Date {
  if (input.expiresAt) return input.expiresAt;
  const ttlDays = input.ttlDays ?? 7;
  if (ttlDays < 1 || ttlDays > 30) {
    throw createHttpError(400, "ttlDays must be between 1 and 30");
  }
  const expires = new Date();
  expires.setDate(expires.getDate() + ttlDays);
  return expires;
}

async function getFdApprovers(societyId: string, excludingMembershipId?: string) {
  const roles = await prisma.societyRole.findMany({
    where: { societyId, permissions: { has: "fixed_deposit.approve_early_payout" } },
    select: { id: true },
  });
  if (!roles.length) return [];
  return prisma.membership.findMany({
    where: {
      societyId,
      deletedAt: null,
      roleId: { in: roles.map((r) => r.id) },
      ...(excludingMembershipId ? { id: { not: excludingMembershipId } } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      role: { select: { id: true, name: true } },
    },
  });
}

type FdForEarlyPayout = Prisma.FixDepositGetPayload<{
  include: {
    customer: true;
    projectType: true;
    transactions: { where: { isDeleted: false }; select: { type: true; amount: true } };
  };
}>;

export interface FdRecalculateCheckInput {
  principalAmount: Prisma.Decimal;
  transactions: { type: TransactionType; amount: Prisma.Decimal }[];
}

function assertEarlyPayoutAllowed(fd: FdForEarlyPayout, amount: Prisma.Decimal) {
  if (fd.status !== ServiceStatus.ACTIVE) {
    throw createHttpError(400, "Early payout requests are only allowed for active FD accounts");
  }
  if (startOfDayUtc(new Date()) >= startOfDayUtc(fd.maturityDate)) {
    throw createHttpError(400, "Early payout workflow applies only before maturity date");
  }
  const totalPayout = fd.transactions
    .filter((t) => t.type === TransactionType.PAYOUT)
    .reduce((s, t) => s.add(t.amount), new Prisma.Decimal(0));
  const payoutRemaining = fd.maturityAmount.sub(totalPayout);
  if (amount.lte(0)) throw createHttpError(400, "Amount must be greater than 0");
  if (amount.gt(payoutRemaining)) {
    throw createHttpError(
      400,
      `Amount cannot exceed remaining maturity payout (${payoutRemaining.toFixed(2)})`,
    );
  }
}

export function assertRecalculateFeasible(
  fd: FdRecalculateCheckInput,
  payoutAmount: Prisma.Decimal,
) {
  const totalCredit = fd.transactions
    .filter((t) => t.type === TransactionType.CREDIT)
    .reduce((s, t) => s.add(t.amount), new Prisma.Decimal(0));
  const newPrincipal = fd.principalAmount.sub(payoutAmount);
  if (newPrincipal.lt(totalCredit)) {
    throw createHttpError(
      400,
      "Recalculating principal would drop booked principal below total credits collected",
    );
  }
}

export function startOfDayUtc(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function computeMaturityAmountAfterPrincipalChange(
  principalAmount: Prisma.Decimal,
  projectType: {
    maturityCalculationMethod: string;
    maturityAmountPerHundred: Prisma.Decimal;
    maturityMultiple: Prisma.Decimal;
    duration: number;
  },
) {
  if (projectType.maturityCalculationMethod === "MULTIPLE_OF_PRINCIPAL") {
    return principalAmount.mul(projectType.maturityMultiple);
  }

  const usesAnnualRateOnPrincipal =
    projectType.maturityCalculationMethod === "INTEREST_MATURITY" ||
    projectType.maturityCalculationMethod === "SIMPLE_INTEREST" ||
    projectType.maturityCalculationMethod === "COMPOUNDING_INTEREST";

  if (usesAnnualRateOnPrincipal) {
    const ratePercent = projectType.maturityAmountPerHundred;
    const years = projectType.duration / 12;
    if (projectType.maturityCalculationMethod === "COMPOUNDING_INTEREST") {
      const p = principalAmount.toNumber();
      const r = ratePercent.toNumber() / 100;
      const maturity = p * Math.pow(1 + r, years);
      return new Prisma.Decimal(maturity.toFixed(2));
    }
    const interest = principalAmount.mul(ratePercent).div(100).mul(new Prisma.Decimal(years));
    return principalAmount.add(interest);
  }

  return principalAmount.div(100).mul(projectType.maturityAmountPerHundred);
}

async function settleApprovedEarlyPayoutImmediately(
  tx: Prisma.TransactionClient,
  actor: Prisma.MembershipModel,
  request: {
    id: string;
    fixDepositId: string;
    amount: Prisma.Decimal;
    recalculatePrincipalAndMaturity: boolean;
  },
) {
  const fd = await tx.fixDeposit.findFirst({
    where: { id: request.fixDepositId, isDeleted: false },
    select: {
      id: true,
      principalAmount: true,
      projectType: {
        select: {
          maturityCalculationMethod: true,
          maturityAmountPerHundred: true,
          maturityMultiple: true,
          duration: true,
        },
      },
      transactions: { where: { isDeleted: false }, select: { type: true, amount: true } },
    },
  });
  if (!fd) {
    throw createHttpError(404, "Fixed deposit account not found");
  }

  await tx.fixDepositTransaction.create({
    data: {
      type: TransactionType.PAYOUT,
      amount: request.amount,
      paymentMethod: null,
      transactionId: null,
      upiId: null,
      chequeNumber: null,
      bankName: null,
      fixDepositId: request.fixDepositId,
      fdEarlyPayoutRequestId: request.id,
      createdBy: actor.userId,
    },
  });

  await logActivity(tx as unknown as Pick<typeof prisma, "membership" | "activityLog">, actor, {
    entityType: ActivityEntityType.FD_ACCOUNT,
    entityId: request.fixDepositId,
    actionType: ActivityActionType.TRANSACTION_ADDED,
    metadata: {
      type: TransactionType.PAYOUT,
      amount: request.amount.toString(),
      fdEarlyPayoutRequestId: request.id,
      autoPostedByApproval: true,
    },
  });

  if (!request.recalculatePrincipalAndMaturity) return;

  assertRecalculateFeasible(fd, request.amount);
  const newPrincipal = fd.principalAmount.sub(request.amount);
  const newMaturity = computeMaturityAmountAfterPrincipalChange(newPrincipal, fd.projectType);
  await tx.fixDeposit.update({
    where: { id: request.fixDepositId },
    data: {
      principalAmount: newPrincipal,
      maturityAmount: newMaturity,
      updatedBy: actor.userId,
    },
  });
}

/** Marks PENDING requests past expiresAt as EXPIRED (no accept/reject in time). Does not affect APPROVED requests or posting the payout. */
async function expirePendingFdEarlyPayoutRequestsPastDeadline(
  societyId: string,
  db: Pick<typeof prisma, "fdEarlyPayoutRequest">,
) {
  await db.fdEarlyPayoutRequest.updateMany({
    where: {
      status: FdEarlyPayoutRequestStatus.PENDING,
      expiresAt: { lte: new Date() },
      fixDeposit: {
        customer: { societyId, isDeleted: false },
      },
    },
    data: {
      status: FdEarlyPayoutRequestStatus.EXPIRED,
      invalidationReason: FdEarlyPayoutInvalidationReason.EXPIRED,
    },
  });
}

export const createFdEarlyPayoutRequest = async (
  actor: Prisma.MembershipModel,
  fixDepositId: string,
  input: CreateFdEarlyPayoutRequestInput,
) => {
  const fd = await prisma.fixDeposit.findFirst({
    where: {
      id: fixDepositId,
      isDeleted: false,
      customer: { societyId: actor.societyId, isDeleted: false },
    },
    include: {
      customer: true,
      projectType: true,
      transactions: { where: { isDeleted: false }, select: { type: true, amount: true } },
    },
  });

  if (!fd) throw createHttpError(404, "Fixed deposit account not found");

  const amount = new Prisma.Decimal(input.amount);
  assertEarlyPayoutAllowed(fd, amount);

  const recalculate = input.recalculatePrincipalAndMaturity === true;
  if (recalculate) {
    assertRecalculateFeasible(fd, amount);
  }

  const expiresAt = resolveExpiresAt(input);
  if (expiresAt.getTime() <= Date.now()) {
    throw createHttpError(400, "expiresAt must be in the future");
  }

  const autoApprove = input.autoApprove === true;
  const requesterName = await membershipDisplayName(actor.id);

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.fdEarlyPayoutRequest.create({
      data: {
        fixDepositId: fd.id,
        requestedByMembershipId: actor.id,
        amount,
        reason: input.reason?.trim() ? input.reason.trim() : null,
        expiresAt,
        recalculatePrincipalAndMaturity: recalculate,
        status: autoApprove
          ? FdEarlyPayoutRequestStatus.APPROVED
          : FdEarlyPayoutRequestStatus.PENDING,
        approvedByMembershipId: autoApprove ? actor.id : null,
        approvedAt: autoApprove ? new Date() : null,
      },
    });

    if (autoApprove) {
      await settleApprovedEarlyPayoutImmediately(tx as unknown as Prisma.TransactionClient, actor, {
        id: row.id,
        fixDepositId: row.fixDepositId,
        amount: row.amount,
        recalculatePrincipalAndMaturity: row.recalculatePrincipalAndMaturity,
      });
    }

    await logActivity(tx, actor, {
      entityType: ActivityEntityType.FD_ACCOUNT,
      entityId: fd.id,
      actionType: autoApprove
        ? ActivityActionType.EARLY_PAYOUT_REQUEST_APPROVED
        : ActivityActionType.EARLY_PAYOUT_REQUEST_CREATED,
      metadata: {
        requestId: row.id,
        amount: row.amount.toString(),
        recalculatePrincipalAndMaturity: row.recalculatePrincipalAndMaturity,
        ...(autoApprove ? { autoApproved: true } : {}),
      },
    });
    return row;
  });

  const approversForEmail = await getFdApprovers(actor.societyId, actor.id);
  const allApprovers = await getFdApprovers(actor.societyId);
  const notifyMembershipIds = new Set(allApprovers.map((m) => m.id));
  notifyMembershipIds.add(actor.id);
  const expiresAtDisplay = formatDateTimeIndia(created.expiresAt);
  await pushFdEarlyPayoutNotificationsToFirestore({
    societyId: actor.societyId,
    notificationType: "FD_EARLY_PAYOUT_REQUEST",
    requestId: created.id,
    fdId: fd.id,
    fdCustomerName: fd.customer.fullName,
    module: "fd",
    accountId: fd.id,
    accountLabel: `${fd.customer.fullName} (${fd.id})`,
    routePath: "/fixed-deposits",
    detailKey: created.id,
    requesterMembershipId: actor.id,
    requesterName,
    status: created.status,
    canAct: !autoApprove,
    approverMembershipIds: [...notifyMembershipIds],
    payoutAmount: created.amount.toString(),
    recalculatePrincipalAndMaturity: created.recalculatePrincipalAndMaturity,
    expiresAt: created.expiresAt.toISOString(),
    expiresAtDisplay,
  });

  const frontendBaseUrl =
    env.FRONTEND_URLS.split(",")
      .map((url) => url.trim())
      .find(Boolean) ?? "";
  const approversWithEmail = approversForEmail.filter((m) => Boolean(m.user.email));
  if (approversWithEmail.length) {
    for (const approver of approversWithEmail) {
      const email = approver.user.email;
      if (!email) continue;
      const notificationDocId = `${created.id}_${approver.id}`;
      const actionPath = `/notifications?docId=${encodeURIComponent(notificationDocId)}&requestId=${encodeURIComponent(created.id)}&accountType=fd&accountId=${encodeURIComponent(fd.id)}`;
      const actionUrl = frontendBaseUrl ? `${frontendBaseUrl}${actionPath}` : undefined;

      await sendFdEarlyPayoutEmail({
        to: [email],
        subject: autoApprove
          ? "FD early payout request auto-approved"
          : "FD early payout request pending approval",
        title: autoApprove ? "FD early payout auto-approved" : "FD early payout request",
        statusLabel: created.status,
        requesterMembershipId: actor.id,
        requesterName,
        fdId: fd.id,
        fdCustomerName: fd.customer.fullName,
        payoutAmount: created.amount.toString(),
        recalculatePrincipalAndMaturity: created.recalculatePrincipalAndMaturity,
        expiresAt: created.expiresAt,
        ...(created.reason ? { reason: created.reason } : {}),
        ...(actionUrl
          ? {
              actionUrl,
              actionText: autoApprove ? "Open notification" : "Accept request",
            }
          : {}),
      });
    }
  }

  return created;
};

export const listFdEarlyPayoutRequests = async (
  actor: Prisma.MembershipModel,
  fixDepositId: string,
) => {
  await expirePendingFdEarlyPayoutRequestsPastDeadline(actor.societyId, prisma);
  return prisma.fdEarlyPayoutRequest.findMany({
    where: {
      fixDepositId,
      fixDeposit: {
        customer: { societyId: actor.societyId, isDeleted: false },
      },
    },
    include: {
      linkedTransactions: {
        where: { isDeleted: false },
        select: { id: true },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });
};

export const listPendingFdEarlyPayoutRequests = async (actor: Prisma.MembershipModel) => {
  await expirePendingFdEarlyPayoutRequestsPastDeadline(actor.societyId, prisma);
  const rows = await prisma.fdEarlyPayoutRequest.findMany({
    where: {
      fixDeposit: {
        customer: { societyId: actor.societyId, isDeleted: false },
      },
      status: FdEarlyPayoutRequestStatus.PENDING,
    },
    include: {
      fixDeposit: {
        include: {
          customer: {
            select: { id: true, fullName: true, phone: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const membershipIds = [...new Set(rows.map((r) => r.requestedByMembershipId))];
  const memberships = await prisma.membership.findMany({
    where: { id: { in: membershipIds } },
    include: { user: { select: { name: true, phone: true } } },
  });
  const nameByMembershipId = new Map(
    memberships.map((m) => [
      m.id,
      m.user?.name?.trim() || m.user?.phone?.trim() || "Unknown member",
    ]),
  );
  return rows.map((r) => ({
    ...r,
    requestedByDisplayName: nameByMembershipId.get(r.requestedByMembershipId) ?? "Unknown member",
    expiresAtDisplay: formatDateTimeIndia(r.expiresAt),
  }));
};

export const approveFdEarlyPayoutRequest = async (
  actor: Prisma.MembershipModel,
  requestId: string,
  options?: { recalculatePrincipalAndMaturity?: boolean },
) => {
  return prisma.$transaction(async (tx) => {
    await expirePendingFdEarlyPayoutRequestsPastDeadline(
      actor.societyId,
      tx as Pick<typeof prisma, "fdEarlyPayoutRequest">,
    );

    const request = await tx.fdEarlyPayoutRequest.findFirst({
      where: {
        id: requestId,
        fixDeposit: { customer: { societyId: actor.societyId, isDeleted: false } },
      },
      include: {
        fixDeposit: {
          include: {
            customer: true,
            projectType: true,
            transactions: { where: { isDeleted: false }, select: { type: true, amount: true } },
          },
        },
      },
    });

    if (!request) throw createHttpError(404, "Early payout request not found");
    if (request.status === FdEarlyPayoutRequestStatus.EXPIRED) {
      throw createHttpError(
        400,
        "This early payout request expired before anyone accepted or rejected it",
      );
    }
    if (request.status !== FdEarlyPayoutRequestStatus.PENDING) return request;

    let recalculate = request.recalculatePrincipalAndMaturity;
    if (options?.recalculatePrincipalAndMaturity !== undefined) {
      recalculate = options.recalculatePrincipalAndMaturity;
    }

    if (recalculate) {
      assertRecalculateFeasible(request.fixDeposit, request.amount);
    }

    const updated = await tx.fdEarlyPayoutRequest.update({
      where: { id: request.id },
      data: {
        status: FdEarlyPayoutRequestStatus.APPROVED,
        approvedByMembershipId: actor.id,
        approvedAt: new Date(),
        recalculatePrincipalAndMaturity: recalculate,
      },
    });

    await settleApprovedEarlyPayoutImmediately(tx as unknown as Prisma.TransactionClient, actor, {
      id: updated.id,
      fixDepositId: updated.fixDepositId,
      amount: updated.amount,
      recalculatePrincipalAndMaturity: updated.recalculatePrincipalAndMaturity,
    });

    await logActivity(tx, actor, {
      entityType: ActivityEntityType.FD_ACCOUNT,
      entityId: request.fixDepositId,
      actionType: ActivityActionType.EARLY_PAYOUT_REQUEST_APPROVED,
      metadata: {
        requestId: request.id,
        amount: request.amount.toString(),
        recalculatePrincipalAndMaturity: recalculate,
      },
    });

    const approvers = await getFdApprovers(actor.societyId);
    const notifyApprove = new Set(approvers.map((a) => a.id));
    notifyApprove.add(request.requestedByMembershipId);
    const [originalRequesterName, approverName] = await Promise.all([
      membershipDisplayName(request.requestedByMembershipId),
      membershipDisplayName(actor.id),
    ]);
    const expiresAtDisplay = formatDateTimeIndia(updated.expiresAt);
    await pushFdEarlyPayoutNotificationsToFirestore({
      societyId: actor.societyId,
      notificationType: "FD_EARLY_PAYOUT_REQUEST",
      requestId: updated.id,
      fdId: request.fixDepositId,
      fdCustomerName: request.fixDeposit.customer.fullName,
      module: "fd",
      accountId: request.fixDepositId,
      accountLabel: `${request.fixDeposit.customer.fullName} (${request.fixDepositId})`,
      routePath: "/fixed-deposits",
      detailKey: updated.id,
      requesterMembershipId: request.requestedByMembershipId,
      requesterName: originalRequesterName,
      status: updated.status,
      canAct: false,
      approverMembershipIds: [...notifyApprove],
      payoutAmount: updated.amount.toString(),
      recalculatePrincipalAndMaturity: updated.recalculatePrincipalAndMaturity,
      expiresAt: updated.expiresAt.toISOString(),
      expiresAtDisplay,
      actedByMembershipId: actor.id,
      actedByName: approverName,
    });

    return updated;
  });
};

export const rejectFdEarlyPayoutRequest = async (
  actor: Prisma.MembershipModel,
  requestId: string,
  rejectionReason?: string,
) => {
  return prisma.$transaction(async (tx) => {
    await expirePendingFdEarlyPayoutRequestsPastDeadline(
      actor.societyId,
      tx as Pick<typeof prisma, "fdEarlyPayoutRequest">,
    );

    const request = await tx.fdEarlyPayoutRequest.findFirst({
      where: {
        id: requestId,
        fixDeposit: { customer: { societyId: actor.societyId, isDeleted: false } },
      },
      include: {
        fixDeposit: { include: { customer: true } },
      },
    });

    if (!request) throw createHttpError(404, "Early payout request not found");
    if (request.status === FdEarlyPayoutRequestStatus.EXPIRED) {
      throw createHttpError(
        400,
        "This early payout request expired before anyone accepted or rejected it",
      );
    }
    if (request.status !== FdEarlyPayoutRequestStatus.PENDING) return request;

    const updated = await tx.fdEarlyPayoutRequest.update({
      where: { id: request.id },
      data: {
        status: FdEarlyPayoutRequestStatus.REJECTED,
        rejectedByMembershipId: actor.id,
        rejectedAt: new Date(),
        rejectionReason: rejectionReason?.trim() ? rejectionReason.trim() : null,
        invalidationReason: FdEarlyPayoutInvalidationReason.MANUAL_REJECT,
      },
    });

    await logActivity(tx, actor, {
      entityType: ActivityEntityType.FD_ACCOUNT,
      entityId: request.fixDepositId,
      actionType: ActivityActionType.EARLY_PAYOUT_REQUEST_REJECTED,
      metadata: {
        requestId: request.id,
        reason: updated.rejectionReason,
      },
    });

    const approvers = await getFdApprovers(actor.societyId);
    const notifyReject = new Set(approvers.map((a) => a.id));
    notifyReject.add(request.requestedByMembershipId);
    const [originalRequesterName, rejectorName] = await Promise.all([
      membershipDisplayName(request.requestedByMembershipId),
      membershipDisplayName(actor.id),
    ]);
    const expiresAtDisplay = formatDateTimeIndia(updated.expiresAt);
    await pushFdEarlyPayoutNotificationsToFirestore({
      societyId: actor.societyId,
      notificationType: "FD_EARLY_PAYOUT_REQUEST",
      requestId: updated.id,
      fdId: request.fixDepositId,
      fdCustomerName: request.fixDeposit.customer.fullName,
      module: "fd",
      accountId: request.fixDepositId,
      accountLabel: `${request.fixDeposit.customer.fullName} (${request.fixDepositId})`,
      routePath: "/fixed-deposits",
      detailKey: updated.id,
      requesterMembershipId: request.requestedByMembershipId,
      requesterName: originalRequesterName,
      status: updated.status,
      canAct: false,
      approverMembershipIds: [...notifyReject],
      payoutAmount: updated.amount.toString(),
      recalculatePrincipalAndMaturity: updated.recalculatePrincipalAndMaturity,
      expiresAt: updated.expiresAt.toISOString(),
      expiresAtDisplay,
      actedByMembershipId: actor.id,
      actedByName: rejectorName,
    });

    return updated;
  });
};
