import { z } from "zod";

const membershipStatusEnum = z.enum(["active", "suspended"]);
const idSchema = z.string().min(1, "Invalid id");
const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Phone must be a valid 10-digit Indian number");
const otpSchema = z.string().trim().length(6, "OTP must be 6 digits");

/** When the value looks like an email (contains @), require a valid email format. */
const refineEmailOrPhoneShape = (
  val: string,
  ctx: z.core.$RefinementCtx,
  message = "Invalid email",
) => {
  if (!val.includes("@")) return;
  const result = z.email(message).safeParse(val);
  if (!result.success) {
    ctx.addIssue({
      code: "custom",
      message: result.error.issues[0]?.message ?? message,
    });
  }
};

const customRoleBodySchema = z.object({
  name: z.string().min(2, "Role name is required").max(50),
  permissions: z.array(z.string().min(1)).min(1, "At least one permission is required"),
});

export const searchUserValidationSchema = z.object({
  body: z.object({
    query: z
      .string()
      .trim()
      .min(1, "Search query is required")
      .superRefine((val, ctx) => refineEmailOrPhoneShape(val, ctx)),
  }),
});

export const listMembersValidationSchema = z.object({
  query: z.object({
    includeDeleted: z.enum(["true", "false"]).optional().default("false"),
  }),
});

export const addMemberValidationSchema = z.object({
  body: z
    .object({
      userId: idSchema.optional(),
      emailOrPhone: z
        .string()
        .trim()
        .optional()
        .superRefine((val, ctx) => {
          if (!val) return;
          refineEmailOrPhoneShape(val, ctx);
        }),
      name: z.string().trim().min(2, "Name is required").max(120).optional(),
      email: z.email("Invalid email").optional(),
      phone: phoneSchema.optional(),
      phoneOtp: otpSchema.optional(),
      emailOtp: otpSchema.optional(),
      roleId: idSchema,
    })
    .superRefine((payload, ctx) => {
      // New-user flow requires name and phone. Email is optional.
      if (!payload.userId) {
        if (!payload.name) {
          ctx.addIssue({
            code: "custom",
            path: ["name"],
            message: "Name is required for new members",
          });
        }
        if (!payload.phone) {
          ctx.addIssue({
            code: "custom",
            path: ["phone"],
            message: "Phone is required for new members",
          });
        }
        if (payload.phone && !payload.phoneOtp) {
          ctx.addIssue({
            code: "custom",
            path: ["phoneOtp"],
            message: "Phone OTP is required",
          });
        }
        if (payload.email && !payload.emailOtp) {
          ctx.addIssue({
            code: "custom",
            path: ["emailOtp"],
            message: "Email OTP is required when email is provided",
          });
        }
      }
    }),
});

export const updateMemberContactValidationSchema = z.object({
  body: z
    .object({
      phone: phoneSchema.optional(),
      email: z.email("Invalid email").optional(),
      phoneOtp: otpSchema.optional(),
      emailOtp: otpSchema.optional(),
    })
    .superRefine((payload, ctx) => {
      const hasPhone = payload.phone !== undefined;
      const hasEmail = payload.email !== undefined;
      if (!hasPhone && !hasEmail) {
        ctx.addIssue({
          code: "custom",
          path: ["phone"],
          message: "Provide phone and/or email to update",
        });
      }
      if (hasPhone && !payload.phoneOtp) {
        ctx.addIssue({
          code: "custom",
          path: ["phoneOtp"],
          message: "Phone OTP is required when phone is updated",
        });
      }
      if (payload.email && !payload.emailOtp) {
        ctx.addIssue({
          code: "custom",
          path: ["emailOtp"],
          message: "Email OTP is required when email is updated",
        });
      }
    }),
});

export const updateRoleValidationSchema = z.object({
  body: z.object({
    roleId: idSchema,
  }),
});

export const updateStatusValidationSchema = z.object({
  body: z.object({
    status: membershipStatusEnum,
  }),
});

export const createCustomRoleValidationSchema = z.object({
  body: customRoleBodySchema,
});

export const updateCustomRoleValidationSchema = z.object({
  body: customRoleBodySchema,
});

export const assignCustomRoleValidationSchema = z.object({
  body: z.object({
    membershipId: idSchema,
  }),
});

export const updateMatrixRolePermissionsValidationSchema = z.object({
  body: z.object({
    permissions: z.array(z.string().min(1)).min(1, "At least one permission is required"),
  }),
});

export type SearchUserValidationSchema = z.infer<typeof searchUserValidationSchema>;
export type ListMembersValidationSchema = z.infer<typeof listMembersValidationSchema>;
export type AddMemberValidationSchema = z.infer<typeof addMemberValidationSchema>;
export type UpdateMemberContactValidationSchema = z.infer<
  typeof updateMemberContactValidationSchema
>;
export type UpdateRoleValidationSchema = z.infer<typeof updateRoleValidationSchema>;
export type UpdateStatusValidationSchema = z.infer<typeof updateStatusValidationSchema>;
export type CreateCustomRoleValidationSchema = z.infer<typeof createCustomRoleValidationSchema>;
export type UpdateCustomRoleValidationSchema = z.infer<typeof updateCustomRoleValidationSchema>;
export type AssignCustomRoleValidationSchema = z.infer<typeof assignCustomRoleValidationSchema>;
export type UpdateMatrixRolePermissionsValidationSchema = z.infer<
  typeof updateMatrixRolePermissionsValidationSchema
>;
