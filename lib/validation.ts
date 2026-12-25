import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(30),
  password: z.string().min(8),
  tenantSlug: z.string().trim().min(2),
});

export const purchaseRequestSchema = z.object({
  clinicName: z.string().trim().min(2).max(160),
  applicantName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).toLowerCase(),
  phone: z.string().trim().min(8).max(30),
  city: z.string().trim().max(100).optional().default(""),
  address: z.string().trim().max(500).optional().default(""),
  specialty: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  planId: z.enum(["BASIC", "PRO", "PREMIUM", "CLINIC"]),
  billingCycle: z.enum(["MONTHLY", "YEARLY"])
}).strict();

export const purchaseProvisionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reject"), requestId: z.string().min(1), adminNote: z.string().trim().max(1000).optional() }).strict(),
  z.object({
    action: z.literal("provision"),
    requestId: z.string().min(1),
    panelId: z.string().trim().min(3).max(50).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    initialPassword: z.string().min(12).refine((value) => new TextEncoder().encode(value).length <= 72),
    amount: z.number().positive().max(1_000_000_000_000),
    adminNote: z.string().trim().max(1000).optional()
  }).strict()
]);

export const changeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(12).refine((value) => new TextEncoder().encode(value).length <= 72)
}).strict().refine((value) => value.currentPassword !== value.newPassword, {
  path: ["newPassword"],
  message: "New password must differ from the current password"
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
  tenantSlug: z.string().trim().min(1),
});

export const superAdminBootstrapSchema = z.object({
  name: z.string().trim().min(2, "نام باید دست‌کم ۲ نویسه باشد.").max(120, "نام بیش از حد طولانی است."),
  email: z.string().trim().email("ایمیل معتبر وارد کنید.").max(254).toLowerCase(),
  phone: z.string().trim().min(8, "شمارهٔ تماس معتبر وارد کنید.").max(30),
  password: z.string().min(12, "رمز باید دست‌کم ۱۲ نویسه باشد.").refine((value) => new TextEncoder().encode(value).length <= 72, "رمز نباید بیش از ۷۲ بایت باشد.")
}).strict();

export const superAdminLoginSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(1).max(72)
}).strict();

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(32),
  password: z.string().min(8),
});

const medicalHistorySchema = z.object({
  allergies: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  chronicDiseases: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  surgeries: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  medications: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  familyHistory: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  notes: z.string().trim().max(4000).optional()
}).strict();

export const patientCreateSchema = z.object({
  nationalId: z.string().trim().min(4),
  firstName: z.string().trim().min(2),
  lastName: z.string().trim().min(2),
  phone: z.string().trim().min(8).max(30),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  birthDate: z.string().datetime().optional(),
  emergencyContact: z
    .object({
      name: z.string().trim().optional(),
      phone: z.string().trim().optional(),
      relationship: z.string().trim().optional(),
    })
    .optional(),
  medicalHistory: medicalHistorySchema.optional(),
});

export const patientUpdateSchema = patientCreateSchema
  .partial()
  .extend({});

const timeString = z.string().trim().regex(timeRegex, "Invalid HH:mm format");

export const appointmentCreateSchema = z
  .object({
    patientId: z.string().trim().min(1),
    date: z.string().trim().datetime(),
    startTime: timeString,
    endTime: timeString,
    type: z.string().trim().min(1),
    notes: z.string().trim().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.startTime >= value.endTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endTime"],
        message: "endTime must be after startTime",
      });
    }
  });

const appointmentUpdatePayloadSchema = z.object({
  patientId: z.string().trim().min(1).optional(),
  date: z.string().trim().datetime().optional(),
  startTime: timeString.optional(),
  endTime: timeString.optional(),
  type: z.string().trim().min(1).optional(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  notes: z.string().trim().optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "PARTIAL"]).optional(),
});

export const appointmentUpdateSchema = appointmentUpdatePayloadSchema;

export const emrCreateSchema = z.object({
  patientId: z.string().trim().min(1),
  doctorId: z.string().trim().min(1),
  appointmentId: z.string().trim().min(1),
  chiefComplaint: z.string().trim().min(2),
  diagnosisIcd10: z.string().trim().optional(),
  diagnosisDescription: z.string().trim().optional(),
  vitals: z
    .object({
      bp: z.string().trim().optional(),
      hr: z.number().int().positive().optional(),
      temp: z.number().positive().optional(),
      weight: z.number().positive().optional(),
    })
    .optional(),
  prescriptions: z
    .array(
      z.object({
        medication: z.string().trim().min(1),
        dosage: z.string().trim().min(1),
        frequency: z.string().trim().min(1),
      }),
    )
    .optional(),
  attachments: z.array(z.string().url()).optional(),
});

export const emrUpdateSchema = emrCreateSchema
  .omit({
    patientId: true,
    doctorId: true,
    appointmentId: true,
  })
  .partial();

export const invoiceCreateSchema = z.object({
  patientId: z.string().trim().min(1).optional(),
  appointmentId: z.string().trim().min(1).optional(),
  subscriptionId: z.string().trim().min(1).optional(),
  amount: z.number().positive(),
  currency: z.string().trim().length(3).default("IRR"),
  status: z
    .enum(["UNPAID", "PARTIAL", "PAID", "CANCELLED", "REFUNDED"])
    .default("UNPAID"),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        price: z.number().nonnegative(),
      }),
    )
    .default([]),
});

export const subscriptionCreateSchema = z.object({
  planId: z.string().trim().min(1),
  amount: z.number().positive(),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]),
});

export const subscriptionStatusSchema = z.object({
  status: z.enum(["ACTIVE", "TRIALING", "PAST_DUE", "CANCELLED", "EXPIRED"]),
});

export const smsQueueSchema = z.object({
  recipient: z.string().trim().min(8),
  message: z.string().trim().min(1),
  metadata: z.record(z.unknown()).optional(),
  idempotencyKey: z.string().trim().optional(),
  provider: z.enum(["kavenegar", "farazsms"]).default("kavenegar"),
});

export const smsRunSchema = z.object({
  limit: z.number().int().min(1).max(1000).optional().default(100),
});

export const patientListQuerySchema = z.object({
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const tenantSchema = z.object({
  name: z.string().trim().min(2),
  slug: z.string().trim().min(2),
  domain: z.string().trim().optional(),
  plan: z.enum(["BASIC", "PRO", "PREMIUM", "CLINIC"]).default("BASIC"),
  status: z.enum(["ACTIVE", "SUSPENDED"]).default("ACTIVE"),
});

export const adminTenantQuerySchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "DELETED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const adminTenantDeleteSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i),
  confirmationSlug: z.string().trim().min(2).max(100),
});

export const adminTenantRestoreSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i),
  action: z.literal("restore"),
});

const workingHoursInputSchema = z.array(z.object({
  day: z.number().int().min(0).max(6),
  startTime: timeString,
  endTime: timeString,
  enabled: z.boolean().default(true)
}).strict()).max(7);

function validateWorkingHours(value: z.infer<typeof workingHoursInputSchema>, ctx: z.RefinementCtx) {
  const days = new Set<number>();
  value.forEach((hours, index) => {
    if (days.has(hours.day)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, "day"], message: "Duplicate working day" });
    days.add(hours.day);
    if (hours.startTime >= hours.endTime) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, "endTime"], message: "End time must follow start time" });
  });
}

const workingHoursSchema = workingHoursInputSchema.superRefine(validateWorkingHours).default([]);

const staffRoleSchema = z.enum(["RECEPTIONIST"]);

export const staffCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).toLowerCase(),
  phone: z.string().trim().min(8).max(30),
  password: z.string().min(12).refine((value) => new TextEncoder().encode(value).length <= 72, "Password exceeds 72 bytes"),
  role: staffRoleSchema,
  workingHours: workingHoursSchema
}).strict();

export const staffUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254).toLowerCase().optional(),
  phone: z.string().trim().min(8).max(30).optional(),
  role: staffRoleSchema.optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "BLOCKED"]).optional(),
  workingHours: workingHoursSchema.optional()
}).strict().refine((value) => Object.keys(value).length > 0, "At least one update is required");

export const onboardingUpdateSchema = z.discriminatedUnion("step", [
  z.object({ step: z.literal(1), clinicName: z.string().trim().min(2), address: z.string().trim().min(5), phone: z.string().trim().min(8) }),
  z.object({ step: z.literal(2), workingHours: workingHoursInputSchema.min(1).superRefine(validateWorkingHours) }),
  z.object({ step: z.literal(3), staffConfirmed: z.literal(true) }),
  z.object({ step: z.literal(4), services: z.array(z.object({ name: z.string().trim().min(2), tariff: z.number().nonnegative(), durationMinutes: z.number().int().min(5).max(480) })).min(1) }),
  z.object({ step: z.literal(5), gateway: z.enum(["KAVE_NEGAR", "FARAZSMS", "NONE"]), sender: z.string().trim().optional() }),
  z.object({ step: z.literal(6), importConfirmed: z.literal(true) }),
  z.object({ step: z.literal(7), verified: z.literal(true) })
]);

export const paymentCreateSchema = z.object({
  invoiceId: z.string().trim().min(1),
  amount: z.number().positive(),
  method: z.enum(["CASH", "CARD", "TRANSFER", "ONLINE"]),
  providerReference: z.string().trim().min(3).max(128).optional()
});

export const paymentConfirmSchema = z.object({
  action: z.literal("confirm"),
  providerReference: z.string().trim().min(3).max(128).optional()
});
