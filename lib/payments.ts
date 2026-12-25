import mongoose from "mongoose";
import { AppError } from "@/lib/errors";
import { toObjectId } from "@/lib/tenant-query";
import { Payment } from "@/models/Payment";
import { Invoice } from "@/models/Invoice";
import { LedgerEntry } from "@/models/LedgerEntry";
import { logAuditEvent } from "@/lib/audit";

export async function confirmCashPayment(input: {
  tenantId: string;
  userId: string;
  paymentId: string;
  providerReference?: string;
}) {
  const tenantId = toObjectId(input.tenantId);
  return mongoose.connection.transaction(async (session) => {
    const payment = await Payment.findOne({ _id: toObjectId(input.paymentId), tenantId }).session(session);
    if (!payment) throw new AppError("PAYMENT_NOT_FOUND", 404);
    if (payment.method !== "CASH") throw new AppError("PROVIDER_CONFIRMATION_REQUIRED", 409);
    if (payment.status !== "PENDING") throw new AppError("PAYMENT_ALREADY_PROCESSED", 409);
    const invoice = await Invoice.findOne({ _id: payment.invoiceId, tenantId }).session(session);
    if (!invoice) throw new AppError("INVOICE_NOT_FOUND", 404);
    if (!["UNPAID", "PARTIAL"].includes(invoice.status)) throw new AppError("INVOICE_NOT_PAYABLE", 409);
    const outstanding = invoice.amount - invoice.discountAmount - invoice.paidAmount;
    if (payment.amount > outstanding) throw new AppError("PAYMENT_EXCEEDS_OUTSTANDING", 409);

    payment.status = "CONFIRMED";
    payment.confirmedAt = new Date();
    if (input.providerReference) payment.providerReference = input.providerReference;
    await payment.save({ session });
    invoice.paidAmount += payment.amount;
    invoice.status = invoice.paidAmount + invoice.discountAmount === invoice.amount ? "PAID" : "PARTIAL";
    if (invoice.status === "PAID") invoice.paidAt = payment.confirmedAt;
    await invoice.save({ session });
    await LedgerEntry.create([{
      tenantId, invoiceId: invoice._id, paymentId: payment._id, type: "PAYMENT",
      amount: payment.amount, currency: invoice.currency, createdBy: toObjectId(input.userId)
    }], { session });
    await logAuditEvent({ tenantId: input.tenantId, actorUserId: input.userId, action: "CASH_PAYMENT_CONFIRMED", target: "Payment", targetId: input.paymentId }, session);
    return { payment, invoice };
  });
}
