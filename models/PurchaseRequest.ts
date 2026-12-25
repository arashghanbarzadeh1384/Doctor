import { Schema, model, models } from "mongoose";

const PurchaseRequestSchema = new Schema({
  clinicName: { type: String, required: true, trim: true, maxlength: 160 },
  applicantName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  city: { type: String, trim: true, maxlength: 100 },
  address: { type: String, trim: true, maxlength: 500 },
  specialty: { type: String, trim: true, maxlength: 120 },
  notes: { type: String, trim: true, maxlength: 2000 },
  planId: { type: String, enum: ["BASIC", "PRO", "PREMIUM", "CLINIC"], required: true },
  billingCycle: { type: String, enum: ["MONTHLY", "YEARLY"], required: true },
  status: { type: String, enum: ["PENDING", "PROVISIONED", "REJECTED"], default: "PENDING", index: true },
  tenantId: { type: Schema.Types.ObjectId, ref: "Tenant" },
  provisionedBy: { type: Schema.Types.ObjectId, ref: "User" },
  provisionedAt: Date,
  adminNote: { type: String, trim: true, maxlength: 1000 }
}, { timestamps: true });

PurchaseRequestSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { status: "PENDING" } });

export const PurchaseRequest = models.PurchaseRequest || model("PurchaseRequest", PurchaseRequestSchema);
