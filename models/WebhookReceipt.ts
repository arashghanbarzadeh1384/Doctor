import { Schema, model, models } from "mongoose";

const WebhookReceiptSchema = new Schema(
  {
    provider: { type: String, enum: ["kavenegar", "farazsms"], required: true },
    eventId: { type: String, required: true },
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true },
    receivedAt: { type: Date, required: true }
  },
  { timestamps: true }
);

WebhookReceiptSchema.index({ provider: 1, eventId: 1 }, { unique: true });
WebhookReceiptSchema.index({ receivedAt: 1 }, { expireAfterSeconds: 172800 });

export const WebhookReceipt = models.WebhookReceipt || model("WebhookReceipt", WebhookReceiptSchema);
