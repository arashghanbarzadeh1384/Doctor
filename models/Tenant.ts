import { Schema, model, models } from "mongoose";

const TenantSchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    domain: { type: String, trim: true, unique: true, sparse: true },
    plan: {
      type: String,
      enum: ["BASIC", "PRO", "PREMIUM", "CLINIC"],
      default: "BASIC"
    },
    status: {
      type: String,
      enum: ["ACTIVE", "SUSPENDED"],
      default: "ACTIVE"
    },
    deletedAt: { type: Date, default: null, index: true },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    quotaRevision: { type: Number, default: 0, select: false },
    settings: {
      branding: {
        logoUrl: String,
        color: String
      },
      sms: {
        gateway: {
          type: String,
          enum: ["KAVE_NEGAR", "FARAZSMS", "NONE"],
          default: "NONE"
        },
        sender: String
      },
      slots: {
        defaultStartHour: { type: Number, default: 8 },
        defaultEndHour: { type: Number, default: 20 },
        timezone: { type: String, default: "Asia/Tehran" }
      }
    },
    onboarding: {
      currentStep: { type: Number, min: 1, max: 7, default: 1 },
      completedSteps: [{ type: Number, min: 1, max: 7 }],
      completedAt: Date,
      profile: { clinicName: String, address: String, phone: String },
      workingHours: [{ day: Number, startTime: String, endTime: String, enabled: Boolean }],
      services: [{ name: String, tariff: Number, durationMinutes: Number }],
      sms: { gateway: String, sender: String },
      importSummary: { imported: Number, duplicates: Number, rejected: Number }
    }
  },
  { timestamps: true }
);

export const Tenant = models.Tenant || model("Tenant", TenantSchema);
