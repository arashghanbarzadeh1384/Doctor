import mongoose from "mongoose";
import type { z } from "zod";
import { AuditLog } from "@/models/AuditLog";
import { Appointment } from "@/models/Appointment";
import { Invoice } from "@/models/Invoice";
import { Patient } from "@/models/Patient";
import { Subscription } from "@/models/Subscription";
import { invoiceCreateSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";
import { toObjectId } from "@/lib/tenant-query";
import { logAuditEvent } from "@/lib/audit";

type InvoiceInput = z.infer<typeof invoiceCreateSchema>;

export async function createInvoiceTransaction(tenantId: string, actorUserId: string, data: InvoiceInput) {
  const tenantObjectId = toObjectId(tenantId);
  const session = await mongoose.startSession();

  try {
    const invoice = await session.withTransaction(async () => {
      if (data.patientId) {
        const patient = await Patient.exists({ _id: toObjectId(data.patientId), tenantId: tenantObjectId }).session(session);
        if (!patient) throw new AppError("PATIENT_NOT_FOUND", 404);
      }

      if (data.appointmentId) {
        const appointment = await Appointment.findOne({
          _id: toObjectId(data.appointmentId),
          tenantId: tenantObjectId
        }).session(session);
        if (!appointment) throw new AppError("APPOINTMENT_NOT_FOUND", 404);
        if (data.patientId && String(appointment.patientId) !== data.patientId) {
          throw new AppError("TENANT_RELATIONSHIP_MISMATCH", 409);
        }
      }

      const [createdInvoice] = await Invoice.create([{
        tenantId: tenantObjectId,
        patientId: data.patientId ? toObjectId(data.patientId) : undefined,
        appointmentId: data.appointmentId ? toObjectId(data.appointmentId) : undefined,
        amount: data.amount,
        currency: data.currency,
        status: data.status,
        items: data.items
      }], { session });

      if (data.subscriptionId) {
        const association = await Subscription.updateOne(
          { _id: toObjectId(data.subscriptionId), tenantId: tenantObjectId },
          { $addToSet: { invoices: createdInvoice._id } },
          { session }
        );
        if (association.matchedCount !== 1) throw new AppError("SUBSCRIPTION_NOT_FOUND", 404);
      }

      await logAuditEvent({
        tenantId,
        actorUserId,
        action: "INVOICE_CREATED",
        target: "Invoice",
        targetId: String(createdInvoice._id)
      }, session);

      return createdInvoice;
    });

    if (!invoice) throw new AppError("INVOICE_TRANSACTION_FAILED", 500);
    return invoice;
  } finally {
    await session.endSession();
  }
}
