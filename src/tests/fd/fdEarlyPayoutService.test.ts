/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/require-await */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, TransactionType } from "@/generated/prisma/client.js";
import { prismaMock } from "@/tests/helpers/mock-prisma.js";
import { makeActorMembership } from "@/tests/helpers/fixtures.js";
import {
  approveFdEarlyPayoutRequest,
  assertRecalculateFeasible,
  createFdEarlyPayoutRequest,
} from "@/services/fdEarlyPayoutService.js";

const { logActivityMock, pushNotificationMock, sendEmailMock } = vi.hoisted(() => ({
  logActivityMock: vi.fn(),
  pushNotificationMock: vi.fn(),
  sendEmailMock: vi.fn(),
}));

vi.mock("@/services/activityService.js", () => ({
  logActivity: logActivityMock,
}));
vi.mock("@/services/firebaseNotificationService.js", () => ({
  pushFdEarlyPayoutNotificationsToFirestore: pushNotificationMock,
}));
vi.mock("@/services/emailService.js", () => ({
  sendFdEarlyPayoutEmail: sendEmailMock,
}));
vi.mock("@/config/dotenv.js", () => ({
  default: {
    FRONTEND_URLS: "http://localhost:3000",
  },
}));

const futureMaturity = new Date(Date.now() + 60 * 86400000);

const fdId = "fd_test_early_payout_1";

const baseFd = {
  id: fdId,
  status: "ACTIVE" as const,
  principalAmount: new Prisma.Decimal(10_000),
  maturityAmount: new Prisma.Decimal(12_000),
  maturityDate: futureMaturity,
  customer: { societyId: "soc1", fullName: "Customer", isDeleted: false },
  projectType: {
    duration: 12,
    maturityCalculationMethod: "SIMPLE_INTEREST" as const,
    maturityAmountPerHundred: new Prisma.Decimal(8),
    maturityMultiple: new Prisma.Decimal(0),
  },
  transactions: [] as { type: TransactionType; amount: Prisma.Decimal }[],
};

describe("fdEarlyPayoutService", () => {
  const actor = makeActorMembership({ societyId: "soc1" }) as any;

  beforeEach(() => {
    logActivityMock.mockReset();
    pushNotificationMock.mockReset();
    sendEmailMock.mockReset();
    prismaMock.$transaction.mockImplementation(async (cb: any) => cb(prismaMock));
  });

  it("rejects create when already at or past maturity date", async () => {
    prismaMock.fixDeposit.findFirst.mockResolvedValueOnce({
      ...baseFd,
      maturityDate: new Date(Date.now() - 86400000),
    } as any);

    await expect(
      createFdEarlyPayoutRequest(actor, baseFd.id, { amount: 100 }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects create when amount exceeds remaining maturity payout", async () => {
    prismaMock.fixDeposit.findFirst.mockResolvedValueOnce({
      ...baseFd,
      transactions: [{ type: TransactionType.PAYOUT, amount: new Prisma.Decimal(11_500) }],
    } as any);

    await expect(
      createFdEarlyPayoutRequest(actor, baseFd.id, { amount: 600 }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects recalculate when new principal would fall below credits", () => {
    expect(() =>
      assertRecalculateFeasible(
        {
          principalAmount: new Prisma.Decimal(10_000),
          transactions: [{ type: TransactionType.CREDIT, amount: new Prisma.Decimal(8000) }],
        },
        new Prisma.Decimal(5000),
      ),
    ).toThrow();
  });

  it("approve applies recalculate override from body", async () => {
    const reqRow = {
      id: "req1",
      fixDepositId: baseFd.id,
      requestedByMembershipId: actor.id,
      amount: new Prisma.Decimal(1000),
      reason: null,
      expiresAt: new Date(Date.now() + 86400000),
      status: "PENDING",
      recalculatePrincipalAndMaturity: false,
      approvedByMembershipId: null,
      approvedAt: null,
      rejectedByMembershipId: null,
      rejectedAt: null,
      rejectionReason: null,
      invalidationReason: null,
      fixDeposit: {
        ...baseFd,
        principalAmount: new Prisma.Decimal(10_000),
        transactions: [{ type: TransactionType.CREDIT, amount: new Prisma.Decimal(9000) }],
      },
    };

    prismaMock.fdEarlyPayoutRequest.findFirst.mockResolvedValueOnce(reqRow as any);
    prismaMock.fdEarlyPayoutRequest.update.mockResolvedValueOnce({
      ...reqRow,
      status: "APPROVED",
      recalculatePrincipalAndMaturity: true,
    } as any);
    prismaMock.societyRole.findMany.mockResolvedValueOnce([] as any);
    prismaMock.membership.findMany.mockResolvedValueOnce([] as any);

    const updated = await approveFdEarlyPayoutRequest(actor, "req1", {
      recalculatePrincipalAndMaturity: true,
    });

    expect(updated.recalculatePrincipalAndMaturity).toBe(true);
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(prismaMock.fdEarlyPayoutRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          recalculatePrincipalAndMaturity: true,
        }),
      }),
    );
  });
});
