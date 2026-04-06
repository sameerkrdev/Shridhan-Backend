-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'PAUSED', 'CANCELLED', 'PAYMENT_FAILED', 'PENDING_ACTIVATION');

-- CreateEnum
CREATE TYPE "MandateStatus" AS ENUM ('ACTIVE', 'PENDING', 'FAILED');

-- CreateEnum
CREATE TYPE "SubscriptionTransactionStatus" AS ENUM ('SUCCESS', 'FAILED', 'PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "LoanStatus" AS ENUM ('ONGOING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "LoanEmiStatus" AS ENUM ('PENDING', 'PAID');

-- CreateEnum
CREATE TYPE "ServiceStatus" AS ENUM ('PENDING_DEPOSIT', 'ACTIVE', 'COMPLETED', 'CLOSED');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('CREDIT', 'PAYOUT', 'DEPOSIT', 'INTEREST_PAYOUT', 'PRINCIPAL_RETURN');

-- CreateEnum
CREATE TYPE "RecurringDepositTransactionType" AS ENUM ('CREDIT', 'PAYOUT');

-- CreateEnum
CREATE TYPE "RecurringDepositInstallmentStatus" AS ENUM ('PENDING', 'OVERDUE', 'PARTIAL', 'PAID');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('FIX_DEPOSIT', 'RECURING_DEPOSIT', 'MONTHLY_INTEREST_SCHEME');

-- CreateEnum
CREATE TYPE "SocietyStatus" AS ENUM ('CREATED', 'RAZORPAY_PENDING', 'ACTIVE');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('UPI', 'CASH', 'CHEQUE');

-- CreateEnum
CREATE TYPE "CustomerAccountType" AS ENUM ('LOAN', 'FIXED_DEPOSIT', 'MONTHLY_INTEREST_SCHEME', 'RECURING_DEPOSIT');

-- CreateEnum
CREATE TYPE "MaturityCalculationMethod" AS ENUM ('PER_RS_100', 'MULTIPLE_OF_PRINCIPAL', 'INTEREST_MATURITY', 'SIMPLE_INTEREST', 'COMPOUNDING_INTEREST');

-- CreateEnum
CREATE TYPE "MisCalculationMethod" AS ENUM ('MONTHLY_PAYOUT_PER_HUNDRED', 'ANNUAL_INTEREST_RATE');

-- CreateEnum
CREATE TYPE "RdFineCalculationMethod" AS ENUM ('FIXED_PER_STREAK_UNIT', 'PROPORTIONAL_PER_HUNDRED');

-- CreateEnum
CREATE TYPE "RdFineWaiveScopeType" AS ENUM ('ALL', 'SELECTED');

-- CreateEnum
CREATE TYPE "RdFineWaiveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'INVALIDATED');

-- CreateEnum
CREATE TYPE "RdFineWaiveInvalidationReason" AS ENUM ('PAID_ALREADY', 'MANUAL_REJECT', 'EXPIRED');

-- CreateEnum
CREATE TYPE "FdEarlyPayoutRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'INVALIDATED');

-- CreateEnum
CREATE TYPE "FdEarlyPayoutInvalidationReason" AS ENUM ('PAID_ALREADY', 'MANUAL_REJECT', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ActivityEntityType" AS ENUM ('FD_PROJECT_TYPE', 'MIS_PROJECT_TYPE', 'RD_PROJECT_TYPE', 'FD_ACCOUNT', 'MIS_ACCOUNT', 'RD_ACCOUNT');

-- CreateEnum
CREATE TYPE "ActivityActionType" AS ENUM ('CREATED', 'UPDATED', 'DELETED', 'STATUS_UPDATED', 'TRANSACTION_ADDED', 'DEPOSIT_ADDED', 'INTEREST_PAID', 'PRINCIPAL_RETURNED', 'PAYMENT_ADDED', 'WAIVE_REQUEST_CREATED', 'WAIVE_REQUEST_APPROVED', 'WAIVE_REQUEST_REJECTED', 'WAIVE_REQUEST_INVALIDATED', 'WAIVED_FINE_APPLIED_IN_PAYMENT', 'WITHDRAWN', 'DOCUMENT_UPLOAD_COMPLETED', 'DOCUMENT_UPDATED', 'DOCUMENT_DELETED', 'EARLY_PAYOUT_REQUEST_CREATED', 'EARLY_PAYOUT_REQUEST_APPROVED', 'EARLY_PAYOUT_REQUEST_REJECTED', 'EARLY_PAYOUT_REQUEST_INVALIDATED');

-- CreateTable
CREATE TABLE "Society" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "zipcode" TEXT NOT NULL,
    "logoUrl" TEXT NOT NULL,
    "status" "SocietyStatus" NOT NULL DEFAULT 'CREATED',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Society_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "societyId" TEXT NOT NULL,
    "entityType" "ActivityEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "actionType" "ActivityActionType" NOT NULL,
    "actorMembershipId" TEXT,
    "actorName" TEXT NOT NULL,
    "actorPhone" TEXT NOT NULL,
    "actorRoleName" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocietyPlanSettings" (
    "id" TEXT NOT NULL,
    "societyId" TEXT NOT NULL,
    "trialStartDate" TIMESTAMP(3),
    "trialEndDate" TIMESTAMP(3),
    "developerOverrideEnabled" BOOLEAN NOT NULL DEFAULT false,
    "setupFeeEnabled" BOOLEAN NOT NULL DEFAULT true,
    "setupFeeAmount" DECIMAL(14,2) NOT NULL DEFAULT 50000,
    "setupFeePaid" BOOLEAN NOT NULL DEFAULT false,
    "setupFeePaidAt" TIMESTAMP(3),
    "setupFeePaymentId" TEXT,
    "customOneTimeFeeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "customOneTimeFeeAmount" DECIMAL(14,2),
    "customOneTimeFeeWaived" BOOLEAN NOT NULL DEFAULT false,
    "customSubscriptionEnabled" BOOLEAN NOT NULL DEFAULT false,
    "customSubscriptionAmount" DECIMAL(14,2),
    "customSubscriptionWaived" BOOLEAN NOT NULL DEFAULT false,
    "billingPolicySetByDeveloperId" TEXT,
    "billingPolicySetReason" TEXT,
    "billingPolicyUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocietyPlanSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "razorpaySubId" TEXT NOT NULL,
    "planName" TEXT NOT NULL,
    "planAmount" DECIMAL(14,2) NOT NULL,
    "billingPeriod" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "oneTimeAddonApplied" BOOLEAN NOT NULL DEFAULT false,
    "oneTimeAddonAmount" DECIMAL(14,2),
    "status" "SubscriptionStatus" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "nextBillingAt" TIMESTAMP(3) NOT NULL,
    "previousBillingAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mandateStatus" "MandateStatus" NOT NULL DEFAULT 'PENDING',
    "mandateUpdatedAt" TIMESTAMP(3),
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "isInGrace" BOOLEAN NOT NULL DEFAULT false,
    "graceEndDate" TIMESTAMP(3),
    "societyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionTransaction" (
    "id" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "SubscriptionTransactionStatus" NOT NULL DEFAULT 'PENDING',
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "razorpayPaymentId" TEXT,
    "razorpayRefundId" TEXT,
    "billingDate" TIMESTAMP(3) NOT NULL,
    "paymentDate" TIMESTAMP(3),
    "refundDate" TIMESTAMP(3),
    "paymentMethod" "PaymentMethod",
    "paymentCycleCount" INTEGER NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionStateTransition" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "fromStatus" "SubscriptionStatus" NOT NULL,
    "toStatus" "SubscriptionStatus" NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionStateTransition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "avatar" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "societyId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "deletedAt" TIMESTAMP(3),
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocietyRole" (
    "id" TEXT NOT NULL,
    "societyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "permissions" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocietyRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "deviceId" TEXT,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "aadhaar" TEXT,
    "pan" TEXT,
    "accountType" "CustomerAccountType" NOT NULL,
    "societyId" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Nominee" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT,
    "email" TEXT,
    "relation" TEXT,
    "aadhaar" TEXT,
    "pan" TEXT,
    "customerId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Nominee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FixedDepositProjectType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minimumAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "maturityMultiple" DECIMAL(14,2) NOT NULL,
    "maturityAmountPerHundred" DECIMAL(14,2) NOT NULL,
    "maturityCalculationMethod" "MaturityCalculationMethod" NOT NULL DEFAULT 'PER_RS_100',
    "duration" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "societyId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FixedDepositProjectType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FixDeposit" (
    "id" TEXT NOT NULL,
    "originalPrincipalAmount" DECIMAL(14,2) NOT NULL,
    "principalAmount" DECIMAL(14,2) NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "maturityAmount" DECIMAL(14,2) NOT NULL,
    "maturityDate" TIMESTAMP(3) NOT NULL,
    "status" "ServiceStatus" NOT NULL,
    "projectTypeId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FixDeposit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FixDepositTransaction" (
    "id" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "month" INTEGER,
    "paymentMethod" "PaymentMethod",
    "transactionId" TEXT,
    "upiId" TEXT,
    "chequeNumber" TEXT,
    "bankName" TEXT,
    "fixDepositId" TEXT NOT NULL,
    "fdEarlyPayoutRequestId" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FixDepositTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FdEarlyPayoutRequest" (
    "id" TEXT NOT NULL,
    "fixDepositId" TEXT NOT NULL,
    "requestedByMembershipId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" "FdEarlyPayoutRequestStatus" NOT NULL DEFAULT 'PENDING',
    "recalculatePrincipalAndMaturity" BOOLEAN NOT NULL DEFAULT false,
    "approvedByMembershipId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedByMembershipId" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "invalidationReason" "FdEarlyPayoutInvalidationReason",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FdEarlyPayoutRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceDocument" (
    "id" TEXT NOT NULL,
    "serviceType" "ServiceType" NOT NULL,
    "serviceEntityId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "contentType" TEXT,
    "sizeBytes" INTEGER,
    "isUploaded" BOOLEAN NOT NULL DEFAULT false,
    "fixDepositId" TEXT,
    "recurringDepositId" TEXT,
    "monthlyInterestSchemeId" TEXT,
    "loanId" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyInterestSchemeProjectType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minimumAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "calculationMethod" "MisCalculationMethod" NOT NULL DEFAULT 'MONTHLY_PAYOUT_PER_HUNDRED',
    "monthlyPayoutAmountPerHundred" DECIMAL(14,2),
    "annualInterestRate" DECIMAL(7,4),
    "duration" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "societyId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyInterestSchemeProjectType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyInterestScheme" (
    "id" TEXT NOT NULL,
    "depositAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "monthlyInterest" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "startDate" TIMESTAMP(3) NOT NULL,
    "maturityAmount" DECIMAL(14,2) NOT NULL,
    "maturityDate" TIMESTAMP(3) NOT NULL,
    "status" "ServiceStatus" NOT NULL,
    "projectTypeId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyInterestScheme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyInterestSchemeTransaction" (
    "id" TEXT NOT NULL,
    "isExpected" BOOLEAN NOT NULL DEFAULT false,
    "month" INTEGER,
    "amount" DECIMAL(14,2) NOT NULL,
    "type" "TransactionType" NOT NULL,
    "paymentMethod" "PaymentMethod",
    "transactionId" TEXT,
    "upiId" TEXT,
    "chequeNumber" TEXT,
    "bankName" TEXT,
    "monthlyInterestSchemeId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyInterestSchemeTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringDepositProjectType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,
    "minimumMonthlyAmount" DECIMAL(14,2) NOT NULL,
    "maturityPerHundred" DECIMAL(14,2) NOT NULL,
    "fineCalculationMethod" "RdFineCalculationMethod" NOT NULL DEFAULT 'FIXED_PER_STREAK_UNIT',
    "fixedOverdueFineAmount" DECIMAL(14,2),
    "fineRatePerHundred" DECIMAL(14,2) NOT NULL,
    "graceDays" INTEGER NOT NULL DEFAULT 0,
    "penaltyMultiplier" DECIMAL(14,2),
    "penaltyStartMonth" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "societyId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringDepositProjectType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringDeposit" (
    "id" TEXT NOT NULL,
    "monthlyAmount" DECIMAL(14,2) NOT NULL,
    "totalPrincipalExpected" DECIMAL(14,2) NOT NULL,
    "expectedMaturityPayout" DECIMAL(14,2) NOT NULL,
    "maturityPerHundredSnapshot" DECIMAL(14,2) NOT NULL,
    "fineCalculationMethodSnapshot" "RdFineCalculationMethod" NOT NULL,
    "fixedOverdueFineAmountSnapshot" DECIMAL(14,2),
    "fineRatePerHundredSnapshot" DECIMAL(14,2) NOT NULL,
    "graceDaysSnapshot" INTEGER NOT NULL,
    "penaltyMultiplierSnapshot" DECIMAL(14,2),
    "penaltyStartMonthSnapshot" INTEGER,
    "startDate" TIMESTAMP(3) NOT NULL,
    "maturityDate" TIMESTAMP(3) NOT NULL,
    "status" "ServiceStatus" NOT NULL,
    "projectTypeId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringDeposit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringDepositInstallment" (
    "id" TEXT NOT NULL,
    "recurringDepositId" TEXT NOT NULL,
    "monthIndex" INTEGER NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "principalAmount" DECIMAL(14,2) NOT NULL,
    "paidPrincipal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "deferredFineAccrued" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "RecurringDepositInstallmentStatus" NOT NULL DEFAULT 'PENDING',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringDepositInstallment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringDepositTransaction" (
    "id" TEXT NOT NULL,
    "recurringDepositId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "principalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "fineAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "type" "RecurringDepositTransactionType" NOT NULL,
    "paymentMethod" "PaymentMethod",
    "transactionId" TEXT,
    "upiId" TEXT,
    "chequeNumber" TEXT,
    "bankName" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringDepositTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringDepositPaymentAllocation" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "installmentId" TEXT NOT NULL,
    "principalApplied" DECIMAL(14,2) NOT NULL,
    "fineApplied" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "waivedFineAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "waivedByRequestId" TEXT,
    "waivedApprovedByMembershipId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecurringDepositPaymentAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RdFineWaiveRequest" (
    "id" TEXT NOT NULL,
    "recurringDepositId" TEXT NOT NULL,
    "requestedByMembershipId" TEXT NOT NULL,
    "scopeType" "RdFineWaiveScopeType" NOT NULL,
    "reason" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" "RdFineWaiveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reduceFromMaturity" BOOLEAN NOT NULL DEFAULT false,
    "approvedByMembershipId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedByMembershipId" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "invalidationReason" "RdFineWaiveInvalidationReason",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RdFineWaiveRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RdFineWaiveRequestMonth" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "monthIndex" INTEGER NOT NULL,
    "waivedFineAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RdFineWaiveRequestMonth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Loan" (
    "id" TEXT NOT NULL,
    "principalAmount" DECIMAL(14,2) NOT NULL,
    "interestRate" DECIMAL(14,2) NOT NULL,
    "fineBaseRate" DECIMAL(14,2) NOT NULL,
    "fineCurrentRate" DECIMAL(14,2) NOT NULL,
    "fineAccumulated" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalPaid" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "startDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "status" "LoanStatus" NOT NULL,
    "customerId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Loan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanEmi" (
    "id" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "fineAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "paidDate" TIMESTAMP(3),
    "status" "LoanEmiStatus" NOT NULL,
    "loanId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoanEmi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Society_name_key" ON "Society"("name");

-- CreateIndex
CREATE INDEX "Society_status_idx" ON "Society"("status");

-- CreateIndex
CREATE INDEX "ActivityLog_societyId_entityType_entityId_createdAt_idx" ON "ActivityLog"("societyId", "entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_societyId_createdAt_idx" ON "ActivityLog"("societyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SocietyPlanSettings_societyId_key" ON "SocietyPlanSettings"("societyId");

-- CreateIndex
CREATE UNIQUE INDEX "SocietyPlanSettings_setupFeePaymentId_key" ON "SocietyPlanSettings"("setupFeePaymentId");

-- CreateIndex
CREATE INDEX "SocietyPlanSettings_societyId_idx" ON "SocietyPlanSettings"("societyId");

-- CreateIndex
CREATE INDEX "SocietyPlanSettings_setupFeePaid_idx" ON "SocietyPlanSettings"("setupFeePaid");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_razorpaySubId_key" ON "Subscription"("razorpaySubId");

-- CreateIndex
CREATE INDEX "Subscription_societyId_idx" ON "Subscription"("societyId");

-- CreateIndex
CREATE INDEX "Subscription_razorpaySubId_idx" ON "Subscription"("razorpaySubId");

-- CreateIndex
CREATE INDEX "Subscription_status_idx" ON "Subscription"("status");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionTransaction_razorpayPaymentId_key" ON "SubscriptionTransaction"("razorpayPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionTransaction_razorpayRefundId_key" ON "SubscriptionTransaction"("razorpayRefundId");

-- CreateIndex
CREATE INDEX "SubscriptionTransaction_subscriptionId_idx" ON "SubscriptionTransaction"("subscriptionId");

-- CreateIndex
CREATE INDEX "SubscriptionTransaction_razorpayPaymentId_idx" ON "SubscriptionTransaction"("razorpayPaymentId");

-- CreateIndex
CREATE INDEX "SubscriptionTransaction_status_idx" ON "SubscriptionTransaction"("status");

-- CreateIndex
CREATE INDEX "SubscriptionStateTransition_subscriptionId_idx" ON "SubscriptionStateTransition"("subscriptionId");

-- CreateIndex
CREATE INDEX "SubscriptionStateTransition_createdAt_idx" ON "SubscriptionStateTransition"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "User_phone_idx" ON "User"("phone");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

-- CreateIndex
CREATE INDEX "Membership_societyId_idx" ON "Membership"("societyId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_societyId_key" ON "Membership"("userId", "societyId");

-- CreateIndex
CREATE INDEX "SocietyRole_societyId_idx" ON "SocietyRole"("societyId");

-- CreateIndex
CREATE UNIQUE INDEX "SocietyRole_societyId_name_key" ON "SocietyRole"("societyId", "name");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE INDEX "RefreshToken_expiresAt_idx" ON "RefreshToken"("expiresAt");

-- CreateIndex
CREATE INDEX "Customer_societyId_idx" ON "Customer"("societyId");

-- CreateIndex
CREATE INDEX "Customer_membershipId_idx" ON "Customer"("membershipId");

-- CreateIndex
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");

-- CreateIndex
CREATE INDEX "Nominee_customerId_idx" ON "Nominee"("customerId");

-- CreateIndex
CREATE INDEX "Nominee_phone_idx" ON "Nominee"("phone");

-- CreateIndex
CREATE INDEX "FixedDepositProjectType_societyId_idx" ON "FixedDepositProjectType"("societyId");

-- CreateIndex
CREATE INDEX "FixedDepositProjectType_name_idx" ON "FixedDepositProjectType"("name");

-- CreateIndex
CREATE INDEX "FixDeposit_projectTypeId_idx" ON "FixDeposit"("projectTypeId");

-- CreateIndex
CREATE INDEX "FixDeposit_customerId_idx" ON "FixDeposit"("customerId");

-- CreateIndex
CREATE INDEX "FixDeposit_maturityDate_idx" ON "FixDeposit"("maturityDate");

-- CreateIndex
CREATE INDEX "FixDepositTransaction_fixDepositId_idx" ON "FixDepositTransaction"("fixDepositId");

-- CreateIndex
CREATE INDEX "FixDepositTransaction_transactionId_idx" ON "FixDepositTransaction"("transactionId");

-- CreateIndex
CREATE INDEX "FixDepositTransaction_createdAt_idx" ON "FixDepositTransaction"("createdAt");

-- CreateIndex
CREATE INDEX "FixDepositTransaction_fdEarlyPayoutRequestId_idx" ON "FixDepositTransaction"("fdEarlyPayoutRequestId");

-- CreateIndex
CREATE INDEX "FdEarlyPayoutRequest_fixDepositId_status_expiresAt_idx" ON "FdEarlyPayoutRequest"("fixDepositId", "status", "expiresAt");

-- CreateIndex
CREATE INDEX "FdEarlyPayoutRequest_requestedByMembershipId_idx" ON "FdEarlyPayoutRequest"("requestedByMembershipId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceDocument_objectKey_key" ON "ServiceDocument"("objectKey");

-- CreateIndex
CREATE INDEX "ServiceDocument_fixDepositId_idx" ON "ServiceDocument"("fixDepositId");

-- CreateIndex
CREATE INDEX "ServiceDocument_isUploaded_idx" ON "ServiceDocument"("isUploaded");

-- CreateIndex
CREATE INDEX "ServiceDocument_serviceType_serviceEntityId_idx" ON "ServiceDocument"("serviceType", "serviceEntityId");

-- CreateIndex
CREATE INDEX "ServiceDocument_recurringDepositId_idx" ON "ServiceDocument"("recurringDepositId");

-- CreateIndex
CREATE INDEX "ServiceDocument_monthlyInterestSchemeId_idx" ON "ServiceDocument"("monthlyInterestSchemeId");

-- CreateIndex
CREATE INDEX "ServiceDocument_loanId_idx" ON "ServiceDocument"("loanId");

-- CreateIndex
CREATE INDEX "MonthlyInterestSchemeProjectType_societyId_idx" ON "MonthlyInterestSchemeProjectType"("societyId");

-- CreateIndex
CREATE INDEX "MonthlyInterestSchemeProjectType_name_idx" ON "MonthlyInterestSchemeProjectType"("name");

-- CreateIndex
CREATE INDEX "MonthlyInterestScheme_projectTypeId_idx" ON "MonthlyInterestScheme"("projectTypeId");

-- CreateIndex
CREATE INDEX "MonthlyInterestScheme_customerId_idx" ON "MonthlyInterestScheme"("customerId");

-- CreateIndex
CREATE INDEX "MonthlyInterestSchemeTransaction_monthlyInterestSchemeId_idx" ON "MonthlyInterestSchemeTransaction"("monthlyInterestSchemeId");

-- CreateIndex
CREATE INDEX "MonthlyInterestSchemeTransaction_transactionId_idx" ON "MonthlyInterestSchemeTransaction"("transactionId");

-- CreateIndex
CREATE INDEX "MonthlyInterestSchemeTransaction_monthlyInterestSchemeId_mo_idx" ON "MonthlyInterestSchemeTransaction"("monthlyInterestSchemeId", "month", "isExpected");

-- CreateIndex
CREATE INDEX "RecurringDepositProjectType_societyId_idx" ON "RecurringDepositProjectType"("societyId");

-- CreateIndex
CREATE INDEX "RecurringDepositProjectType_name_idx" ON "RecurringDepositProjectType"("name");

-- CreateIndex
CREATE INDEX "RecurringDeposit_projectTypeId_idx" ON "RecurringDeposit"("projectTypeId");

-- CreateIndex
CREATE INDEX "RecurringDeposit_customerId_idx" ON "RecurringDeposit"("customerId");

-- CreateIndex
CREATE INDEX "RecurringDepositInstallment_recurringDepositId_dueDate_idx" ON "RecurringDepositInstallment"("recurringDepositId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "RecurringDepositInstallment_recurringDepositId_monthIndex_key" ON "RecurringDepositInstallment"("recurringDepositId", "monthIndex");

-- CreateIndex
CREATE INDEX "RecurringDepositTransaction_recurringDepositId_idx" ON "RecurringDepositTransaction"("recurringDepositId");

-- CreateIndex
CREATE INDEX "RecurringDepositTransaction_transactionId_idx" ON "RecurringDepositTransaction"("transactionId");

-- CreateIndex
CREATE INDEX "RecurringDepositPaymentAllocation_transactionId_idx" ON "RecurringDepositPaymentAllocation"("transactionId");

-- CreateIndex
CREATE INDEX "RecurringDepositPaymentAllocation_installmentId_idx" ON "RecurringDepositPaymentAllocation"("installmentId");

-- CreateIndex
CREATE INDEX "RecurringDepositPaymentAllocation_waivedByRequestId_idx" ON "RecurringDepositPaymentAllocation"("waivedByRequestId");

-- CreateIndex
CREATE INDEX "RdFineWaiveRequest_recurringDepositId_status_expiresAt_idx" ON "RdFineWaiveRequest"("recurringDepositId", "status", "expiresAt");

-- CreateIndex
CREATE INDEX "RdFineWaiveRequest_requestedByMembershipId_idx" ON "RdFineWaiveRequest"("requestedByMembershipId");

-- CreateIndex
CREATE INDEX "RdFineWaiveRequestMonth_requestId_idx" ON "RdFineWaiveRequestMonth"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "RdFineWaiveRequestMonth_requestId_monthIndex_key" ON "RdFineWaiveRequestMonth"("requestId", "monthIndex");

-- CreateIndex
CREATE INDEX "Loan_customerId_idx" ON "Loan"("customerId");

-- CreateIndex
CREATE INDEX "LoanEmi_loanId_idx" ON "LoanEmi"("loanId");

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocietyPlanSettings" ADD CONSTRAINT "SocietyPlanSettings_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionTransaction" ADD CONSTRAINT "SubscriptionTransaction_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionStateTransition" ADD CONSTRAINT "SubscriptionStateTransition_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "SocietyRole"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocietyRole" ADD CONSTRAINT "SocietyRole_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Nominee" ADD CONSTRAINT "Nominee_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FixedDepositProjectType" ADD CONSTRAINT "FixedDepositProjectType_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FixDeposit" ADD CONSTRAINT "FixDeposit_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FixDeposit" ADD CONSTRAINT "FixDeposit_projectTypeId_fkey" FOREIGN KEY ("projectTypeId") REFERENCES "FixedDepositProjectType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FixDepositTransaction" ADD CONSTRAINT "FixDepositTransaction_fixDepositId_fkey" FOREIGN KEY ("fixDepositId") REFERENCES "FixDeposit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FixDepositTransaction" ADD CONSTRAINT "FixDepositTransaction_fdEarlyPayoutRequestId_fkey" FOREIGN KEY ("fdEarlyPayoutRequestId") REFERENCES "FdEarlyPayoutRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FdEarlyPayoutRequest" ADD CONSTRAINT "FdEarlyPayoutRequest_fixDepositId_fkey" FOREIGN KEY ("fixDepositId") REFERENCES "FixDeposit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDocument" ADD CONSTRAINT "ServiceDocument_fixDepositId_fkey" FOREIGN KEY ("fixDepositId") REFERENCES "FixDeposit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDocument" ADD CONSTRAINT "ServiceDocument_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDocument" ADD CONSTRAINT "ServiceDocument_monthlyInterestSchemeId_fkey" FOREIGN KEY ("monthlyInterestSchemeId") REFERENCES "MonthlyInterestScheme"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDocument" ADD CONSTRAINT "ServiceDocument_recurringDepositId_fkey" FOREIGN KEY ("recurringDepositId") REFERENCES "RecurringDeposit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyInterestSchemeProjectType" ADD CONSTRAINT "MonthlyInterestSchemeProjectType_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyInterestScheme" ADD CONSTRAINT "MonthlyInterestScheme_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyInterestScheme" ADD CONSTRAINT "MonthlyInterestScheme_projectTypeId_fkey" FOREIGN KEY ("projectTypeId") REFERENCES "MonthlyInterestSchemeProjectType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyInterestSchemeTransaction" ADD CONSTRAINT "MonthlyInterestSchemeTransaction_monthlyInterestSchemeId_fkey" FOREIGN KEY ("monthlyInterestSchemeId") REFERENCES "MonthlyInterestScheme"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDepositProjectType" ADD CONSTRAINT "RecurringDepositProjectType_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDeposit" ADD CONSTRAINT "RecurringDeposit_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDeposit" ADD CONSTRAINT "RecurringDeposit_projectTypeId_fkey" FOREIGN KEY ("projectTypeId") REFERENCES "RecurringDepositProjectType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDepositInstallment" ADD CONSTRAINT "RecurringDepositInstallment_recurringDepositId_fkey" FOREIGN KEY ("recurringDepositId") REFERENCES "RecurringDeposit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDepositTransaction" ADD CONSTRAINT "RecurringDepositTransaction_recurringDepositId_fkey" FOREIGN KEY ("recurringDepositId") REFERENCES "RecurringDeposit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDepositPaymentAllocation" ADD CONSTRAINT "RecurringDepositPaymentAllocation_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "RecurringDepositInstallment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDepositPaymentAllocation" ADD CONSTRAINT "RecurringDepositPaymentAllocation_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "RecurringDepositTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringDepositPaymentAllocation" ADD CONSTRAINT "RecurringDepositPaymentAllocation_waivedByRequestId_fkey" FOREIGN KEY ("waivedByRequestId") REFERENCES "RdFineWaiveRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RdFineWaiveRequest" ADD CONSTRAINT "RdFineWaiveRequest_recurringDepositId_fkey" FOREIGN KEY ("recurringDepositId") REFERENCES "RecurringDeposit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RdFineWaiveRequestMonth" ADD CONSTRAINT "RdFineWaiveRequestMonth_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "RdFineWaiveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanEmi" ADD CONSTRAINT "LoanEmi_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
