import { z } from "zod";

const uuidSchema = z.uuid();
const cuidSchema = z.string().cuid("Invalid member id");
const paymentMethodSchema = z.enum(["UPI", "CASH", "CHEQUE"]);
const skipFinePolicySchema = z.enum(["none", "all", "selected"]);
const waiveScopeTypeSchema = z.enum(["all", "selected"]);
const emptyStringToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }, schema.optional());
const panToUppercaseOptionalSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    return trimmed.toUpperCase();
  },
  z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "PAN must be valid (ABCDE1234F)")
    .optional(),
);
const phoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, "Phone must be a valid 10-digit Indian number");
const aadhaarSchema = z.string().regex(/^\d{12}$/, "Aadhaar must be exactly 12 digits");
const upiIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/, "UPI ID must be valid (example@bank)");
const relationSchema = z.string().trim().min(2, "Relation is required").max(120);

export const createRdProjectTypeSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, "Name is required").max(120),
      duration: z.number().int().min(1, "Duration must be at least 1 month").max(360),
      minimumMonthlyAmount: z
        .number()
        .min(1, "Minimum monthly amount must be greater than 0")
        .max(100000000),
      maturityPerHundred: z.number().min(0, "Maturity per hundred cannot be negative").max(1000000),
      fineCalculationMethod: z.enum(["FIXED_PER_STREAK_UNIT", "PROPORTIONAL_PER_HUNDRED"]),
      fixedOverdueFineAmount: z.number().min(0).max(100000000).optional(),
      fineRatePerHundred: z.number().min(0, "Fine rate cannot be negative").max(1000000).optional(),
      graceDays: z.number().int().min(0).max(365),
      penaltyMultiplier: z
        .number()
        .min(0, "Penalty multiplier cannot be negative")
        .max(1000)
        .optional(),
      penaltyStartMonth: z.number().int().min(1).max(360).optional(),
    })
    .superRefine((payload, ctx) => {
      if (payload.fineCalculationMethod === "FIXED_PER_STREAK_UNIT") {
        if (payload.fixedOverdueFineAmount === undefined) {
          ctx.addIssue({
            code: "custom",
            path: ["fixedOverdueFineAmount"],
            message: "Fixed overdue fine amount is required for fixed fee mode",
          });
        }
      } else if (payload.fineRatePerHundred === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["fineRatePerHundred"],
          message: "Fine rate per hundred is required for proportional fee mode",
        });
      }
    }),
});

export const listRdProjectTypesSchema = z.object({
  query: z.object({
    includeDeleted: z.enum(["true", "false"]).optional().default("false"),
    includeArchived: z.enum(["true", "false"]).optional().default("false"),
  }),
});

export const deleteRdProjectTypeSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
});

export const createRdAccountSchema = z.object({
  body: z
    .object({
      referrerMembershipId: cuidSchema,
      customer: z.object({
        fullName: z.string().trim().min(2, "Customer name is required").max(150),
        phone: phoneSchema,
        email: emptyStringToUndefined(z.email("Invalid customer email")),
        address: z.string().max(500).optional(),
        aadhaar: emptyStringToUndefined(aadhaarSchema),
        pan: panToUppercaseOptionalSchema,
      }),
      nominees: z
        .array(
          z.object({
            name: z.string().trim().min(2, "Nominee name is required").max(150),
            phone: phoneSchema,
            relation: relationSchema.optional(),
            address: z.string().max(500).optional(),
            aadhaar: emptyStringToUndefined(aadhaarSchema),
            pan: panToUppercaseOptionalSchema,
          }),
        )
        .min(1, "At least one nominee is required")
        .max(5, "You can add up to 5 nominees only"),
      rd: z.object({
        projectTypeId: uuidSchema,
        monthlyAmount: z.number().min(1, "Monthly amount must be greater than 0").max(100000000),
        startDate: z.coerce.date(),
      }),
      payment: z
        .object({
          amount: z.number().min(1, "Payment amount must be greater than 0").optional(),
          paymentMethod: paymentMethodSchema.optional(),
          transactionId: emptyStringToUndefined(z.string().max(120)),
          upiId: emptyStringToUndefined(upiIdSchema),
          chequeNumber: emptyStringToUndefined(z.string().min(4).max(120)),
          bankName: emptyStringToUndefined(z.string().min(2).max(120)),
        })
        .optional(),
      documents: z
        .array(
          z.object({
            fileName: z.string().trim().min(1).max(255),
            displayName: z.string().trim().min(1).max(255),
            contentType: z.string().max(120).optional(),
            sizeBytes: z
              .number()
              .int()
              .positive()
              .max(100 * 1024 * 1024)
              .optional(),
          }),
        )
        .optional(),
    })
    .refine((payload) => payload.rd.startDate.getFullYear() >= 2000, {
      message: "Start date must be valid",
      path: ["rd", "startDate"],
    })
    .refine(
      (payload) => {
        const phones = payload.nominees.map((nominee) => nominee.phone);
        return new Set(phones).size === phones.length;
      },
      {
        message: "Nominee phone numbers must be unique",
        path: ["nominees"],
      },
    )
    .superRefine((payload, ctx) => {
      const payment = payload.payment;
      if (!payment) return;

      if (payment.amount !== undefined && payment.paymentMethod === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["payment", "paymentMethod"],
          message: "Payment method is required when amount is provided",
        });
      }

      if (payment.paymentMethod === "UPI") {
        if (!payment.upiId) {
          ctx.addIssue({
            code: "custom",
            path: ["payment", "upiId"],
            message: "UPI ID is required for UPI payments",
          });
        }
        if (!payment.transactionId) {
          ctx.addIssue({
            code: "custom",
            path: ["payment", "transactionId"],
            message: "Transaction ID is required for UPI payments",
          });
        }
      }

      if (payment.paymentMethod === "CHEQUE") {
        if (!payment.chequeNumber) {
          ctx.addIssue({
            code: "custom",
            path: ["payment", "chequeNumber"],
            message: "Cheque number is required for cheque payments",
          });
        }
        if (!payment.bankName) {
          ctx.addIssue({
            code: "custom",
            path: ["payment", "bankName"],
            message: "Bank name is required for cheque payments",
          });
        }
      }
    }),
});

export const getRdDetailSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
});

export const updateRdAccountSchema = z
  .object({
    params: z.object({
      id: uuidSchema,
    }),
    body: z.object({
      customer: z.object({
        fullName: z.string().trim().min(2, "Customer name is required").max(150),
        phone: phoneSchema,
        email: emptyStringToUndefined(z.email("Invalid customer email")),
        address: z.string().max(500).optional(),
        aadhaar: emptyStringToUndefined(aadhaarSchema),
        pan: panToUppercaseOptionalSchema,
      }),
      nominees: z
        .array(
          z.object({
            name: z.string().trim().min(2, "Nominee name is required").max(150),
            phone: phoneSchema,
            relation: relationSchema.optional(),
            address: z.string().max(500).optional(),
            aadhaar: emptyStringToUndefined(aadhaarSchema),
            pan: panToUppercaseOptionalSchema,
          }),
        )
        .min(1, "At least one nominee is required")
        .max(5, "You can add up to 5 nominees only"),
    }),
  })
  .refine(
    (payload) => {
      const phones = payload.body.nominees.map((nominee) => nominee.phone);
      return new Set(phones).size === phones.length;
    },
    {
      message: "Nominee phone numbers must be unique",
      path: ["body", "nominees"],
    },
  );

export const listRdAccountsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
    sortBy: z
      .enum(["id", "customer_name", "phone", "monthly_amount", "maturity_date", "status"])
      .optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
    search: z.string().trim().max(120).optional(),
    includeDeleted: z.enum(["true", "false"]).optional().default("false"),
  }),
});

export const previewRdPaymentSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
  body: z
    .object({
      amount: z.number().min(0).max(100000000).optional(),
      months: z.array(z.number().int().min(1)).optional(),
      skipFinePolicy: skipFinePolicySchema.optional(),
      skipFineMonths: z.array(z.number().int().min(1)).optional(),
      waiveRequestId: uuidSchema.optional(),
    })
    .superRefine((payload, ctx) => {
      if (payload.amount !== undefined && payload.amount <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["amount"],
          message: "Amount must be greater than 0 when provided",
        });
      }
      if (
        payload.skipFinePolicy === "selected" &&
        (!payload.skipFineMonths || payload.skipFineMonths.length === 0)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["skipFineMonths"],
          message: "Select at least one month when skipFinePolicy is selected",
        });
      }
    }),
});

export const payRdSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
  body: z
    .object({
      amount: z.number().min(1, "Payment amount must be greater than 0").max(100000000),
      months: z.array(z.number().int().min(1)).optional(),
      skipFinePolicy: skipFinePolicySchema.optional(),
      skipFineMonths: z.array(z.number().int().min(1)).optional(),
      waiveRequestId: uuidSchema.optional(),
      paymentMethod: paymentMethodSchema.optional(),
      transactionId: emptyStringToUndefined(z.string().max(120)),
      upiId: emptyStringToUndefined(upiIdSchema),
      bankName: emptyStringToUndefined(z.string().min(2).max(120)),
      chequeNumber: emptyStringToUndefined(z.string().min(4).max(120)),
    })
    .superRefine((payload, ctx) => {
      if (payload.paymentMethod === "UPI") {
        if (!payload.upiId) {
          ctx.addIssue({
            code: "custom",
            path: ["upiId"],
            message: "UPI ID is required for UPI payments",
          });
        }
        if (!payload.transactionId) {
          ctx.addIssue({
            code: "custom",
            path: ["transactionId"],
            message: "Transaction ID is required for UPI payments",
          });
        }
      }
      if (payload.paymentMethod === "CHEQUE") {
        if (!payload.chequeNumber) {
          ctx.addIssue({
            code: "custom",
            path: ["chequeNumber"],
            message: "Cheque number is required for cheque payments",
          });
        }
        if (!payload.bankName) {
          ctx.addIssue({
            code: "custom",
            path: ["bankName"],
            message: "Bank name is required for cheque payments",
          });
        }
      }
      if (
        payload.skipFinePolicy === "selected" &&
        (!payload.skipFineMonths || payload.skipFineMonths.length === 0)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["skipFineMonths"],
          message: "Select at least one month when skipFinePolicy is selected",
        });
      }
    }),
});

export const withdrawRdSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
  body: z
    .object({
      deductDeferredFinesFromMaturity: z.boolean().optional(),
      fineDeductionMode: z.enum(["all", "marked_only"]).optional(),
      paymentMethod: paymentMethodSchema.optional(),
      transactionId: emptyStringToUndefined(z.string().max(120)),
      upiId: emptyStringToUndefined(upiIdSchema),
      bankName: emptyStringToUndefined(z.string().min(2).max(120)),
      chequeNumber: emptyStringToUndefined(z.string().min(4).max(120)),
    })
    .superRefine((payload, ctx) => {
      if (payload.paymentMethod === "UPI") {
        if (!payload.upiId) {
          ctx.addIssue({
            code: "custom",
            path: ["upiId"],
            message: "UPI ID is required for UPI payments",
          });
        }
        if (!payload.transactionId) {
          ctx.addIssue({
            code: "custom",
            path: ["transactionId"],
            message: "Transaction ID is required for UPI payments",
          });
        }
      }
      if (payload.paymentMethod === "CHEQUE") {
        if (!payload.chequeNumber) {
          ctx.addIssue({
            code: "custom",
            path: ["chequeNumber"],
            message: "Cheque number is required for cheque payments",
          });
        }
        if (!payload.bankName) {
          ctx.addIssue({
            code: "custom",
            path: ["bankName"],
            message: "Bank name is required for cheque payments",
          });
        }
      }
    }),
});

export const deleteRdAccountSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
});

export const completeRdDocumentUploadSchema = z.object({
  params: z.object({
    id: uuidSchema,
    documentId: uuidSchema,
  }),
});

export const createRdFineWaiveRequestSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
  body: z
    .object({
      scopeType: waiveScopeTypeSchema,
      months: z.array(z.number().int().min(1)).optional(),
      ttlDays: z.number().int().min(1).max(30).optional(),
      expiresAt: z.coerce.date().optional(),
      reduceFromMaturity: z.boolean().optional(),
      reason: z.string().trim().max(1000).optional(),
      autoApprove: z.boolean().optional(),
    })
    .superRefine((payload, ctx) => {
      if (payload.scopeType === "selected" && (!payload.months || payload.months.length === 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["months"],
          message: "Select at least one month for selected scope",
        });
      }
      if (payload.ttlDays !== undefined && payload.expiresAt !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["ttlDays"],
          message: "Provide either ttlDays or expiresAt, not both",
        });
      }
    }),
});

export const listRdFineWaiveRequestsSchema = z.object({
  params: z.object({
    id: uuidSchema,
  }),
});

export const approveRdFineWaiveRequestSchema = z.object({
  params: z.object({
    requestId: uuidSchema,
  }),
});

export const rejectRdFineWaiveRequestSchema = z.object({
  params: z.object({
    requestId: uuidSchema,
  }),
  body: z.object({
    rejectionReason: z.string().trim().max(1000).optional(),
  }),
});

export const listPendingRdFineWaiveRequestsSchema = z.object({
  query: z.object({}),
});
