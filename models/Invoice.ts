import { Schema, model, models } from "mongoose";

const InvoiceSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: "Patient" },
    appointmentId: { type: Schema.Types.ObjectId, ref: "Appointment" },
    amount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "IRR" },
    status: {
      type: String,
      enum: ["UNPAID", "PARTIAL", "PAID", "CANCELLED", "REFUNDED"],
      default: "UNPAID"
    },
    issuedAt: { type: Date, default: Date.now },
    paidAt: { type: Date },
    items: [{ name: String, price: Number }]
  },
  { timestamps: true }
);

InvoiceSchema.index({ tenantId: 1, status: 1, issuedAt: -1 });

export const Invoice = models.Invoice || model("Invoice", InvoiceSchema);
