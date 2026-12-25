import { Schema, model, models } from "mongoose";

const PaymentSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true, index: true },
  amount: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ["CASH", "CARD", "TRANSFER", "ONLINE"], required: true },
  status: { type: String, enum: ["PENDING", "CONFIRMED", "FAILED", "REFUNDED"], default: "PENDING" },
  providerReference: { type: String, trim: true },
  confirmedAt: Date,
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

PaymentSchema.index({ tenantId: 1, invoiceId: 1, createdAt: -1 });
PaymentSchema.index({ tenantId: 1, providerReference: 1 }, { unique: true, partialFilterExpression: { providerReference: { $type: "string" } } });

export const Payment = models.Payment || model("Payment", PaymentSchema);
