import { Schema, model, models } from "mongoose";

const NotificationSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    channel: {
      type: String,
      enum: ["SMS", "EMAIL", "IN_APP"],
      default: "IN_APP"
    },
    provider: {
      type: String,
      enum: ["KAVE_NEGAR", "FARAZSMS"],
      default: "KAVE_NEGAR"
    },
    recipient: { type: String, required: true },
    template: { type: String },
    payload: { type: Schema.Types.Mixed },
    status: {
      type: String,
      enum: ["PENDING", "PROCESSING", "SENT", "FAILED", "RETRYING"],
      default: "PENDING"
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    nextAttemptAt: { type: Date },
    processingStartedAt: { type: Date },
    idempotencyKey: { type: String, required: true },
    externalId: String,
    failureReason: String,
    sentAt: Date,
    webhookReceivedAt: Date,
    readAt: Date
  },
  { timestamps: true }
);

NotificationSchema.index({ tenantId: 1, idempotencyKey: 1 }, { unique: true });

export const Notification = models.Notification || model("Notification", NotificationSchema);
