import { Schema, model, models } from "mongoose";

const AuditLogSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User" },
    actorType: { type: String, enum: ["USER", "ANONYMOUS", "SYSTEM"], required: true },
    action: { type: String, required: true },
    target: { type: String },
    targetId: { type: String },
    ip: { type: String },
    userAgent: { type: String },
    metadata: { type: Schema.Types.Mixed }
  },
  { timestamps: true }
);

AuditLogSchema.index({ tenantId: 1, createdAt: -1 });

export const AuditLog = models.AuditLog || model("AuditLog", AuditLogSchema);
