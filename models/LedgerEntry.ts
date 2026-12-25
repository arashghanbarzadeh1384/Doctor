import { Schema, model, models } from "mongoose";

const LedgerEntrySchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true, index: true },
  paymentId: { type: Schema.Types.ObjectId, ref: "Payment" },
  type: { type: String, enum: ["INVOICE", "PAYMENT", "REFUND", "DISCOUNT"], required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: "IRR" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  metadata: { type: Schema.Types.Mixed }
}, { timestamps: true });

LedgerEntrySchema.index({ tenantId: 1, createdAt: -1 });
LedgerEntrySchema.index({ tenantId: 1, paymentId: 1, type: 1 }, { unique: true, partialFilterExpression: { paymentId: { $type: "objectId" }, type: "PAYMENT" } });

export const LedgerEntry = models.LedgerEntry || model("LedgerEntry", LedgerEntrySchema);
