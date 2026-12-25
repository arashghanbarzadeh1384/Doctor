import { Schema, model, models } from "mongoose";

  const UserSchema = new Schema(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: function (this: { role?: string }) { return this.role !== "SUPER_ADMIN"; },
      index: true
    },
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: false, index: true },
    workspaceOwner: { type: Boolean, default: false, select: false },
    name: { type: String, required: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["SUPER_ADMIN", "DOCTOR", "CLINIC_OWNER", "RECEPTIONIST", "ACCOUNTANT", "PATIENT"],
      required: true,
      default: "RECEPTIONIST"
    },
    permissions: [{ type: String }],
    workingHours: [{ day: { type: Number, min: 0, max: 6 }, startTime: String, endTime: String, enabled: { type: Boolean, default: true } }],
    isTwoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: String,
    passwordResetToken: String,
    passwordResetExpires: Date,
    sessionVersion: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE", "BLOCKED"],
      default: "ACTIVE"
    }
  },
  { timestamps: true }
);

UserSchema.index({ tenantId: 1, email: 1 }, { unique: true });
UserSchema.index({ tenantId: 1, phone: 1 }, { unique: true });
UserSchema.index({ passwordResetToken: 1, passwordResetExpires: 1 }, { sparse: true });

export const User = models.User || model("User", UserSchema);
