import { Schema, model, models } from "mongoose";

const SubscriptionSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    planId: { type: String, required: true },
    amount: { type: Number, required: true },
    billingCycle: {
      type: String,
      enum: ["MONTHLY", "YEARLY"],
      required: true
    },
    status: {
      type: String,
      enum: ["ACTIVE", "TRIALING", "PAST_DUE", "CANCELLED", "EXPIRED"],
      default: "TRIALING"
    },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, required: true },
    invoices: [{ type: Schema.Types.ObjectId, ref: "Invoice" }]
  },
  { timestamps: true }
);

export const Subscription = models.Subscription || model("Subscription", SubscriptionSchema);
