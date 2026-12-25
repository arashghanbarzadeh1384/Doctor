import { NextRequest } from "next/server";
import { trusted } from "mongoose";
import { AppError } from "@/lib/errors";
import { hasPermission } from "@/lib/tenant";
import { requireTenantContext, withPermission, withTenantFilter } from "@/lib/api";
import { toObjectId } from "@/lib/tenant-query";
import { Appointment } from "@/models/Appointment";
import { EMR } from "@/models/EMR";
import { Invoice } from "@/models/Invoice";
import { MedicalFile } from "@/models/MedicalFile";
import { Patient } from "@/models/Patient";
import { Payment } from "@/models/Payment";

type Params = { params: Promise<{ id: string }> };

type TimelineEvent = {
  id: string;
  type: "registration" | "appointment" | "visit" | "diagnosis" | "prescription" | "payment" | "file";
  at: Date;
  title: string;
  detail?: string;
};

export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "patient:read", async (ctx) => {
    requireTenantContext(ctx);
    if (ctx.role === "PATIENT" && (!ctx.patientId || ctx.patientId !== id)) {
      throw new AppError("FORBIDDEN", 403);
    }

    const patientId = toObjectId(id);
    const patient = await Patient.findOne(withTenantFilter(ctx, { _id: patientId })).lean() as any;
    if (!patient) throw new AppError("PATIENT_NOT_FOUND", 404);

    const canReadAppointments = hasPermission(ctx.role, "appointment:write");
    const canReadEmr = hasPermission(ctx.role, "emr:write");
    const canReadFinance = hasPermission(ctx.role, "finance:write");
    const appointmentsPromise = canReadAppointments
      ? Appointment.find(withTenantFilter(ctx, { patientId }))
          .select("date startTime endTime type status notes createdAt")
          .sort({ date: -1, startTime: -1 })
          .limit(100)
          .lean()
      : Promise.resolve([]);
    const recordsPromise = canReadEmr
      ? EMR.find(withTenantFilter(ctx, { patientId }))
          .select("chiefComplaint diagnosis vitals prescriptions attachments appointmentId doctorId createdAt updatedAt")
          .sort({ createdAt: -1 })
          .limit(100)
          .lean()
      : Promise.resolve([]);
    const filesPromise = canReadEmr
      ? MedicalFile.find(withTenantFilter(ctx, { patientId, status: "ACTIVE" }))
          .select("originalName mimeType size uploadedBy createdAt emrId")
          .sort({ createdAt: -1 })
          .limit(100)
          .lean()
      : Promise.resolve([]);
    const invoicesPromise = canReadFinance
      ? Invoice.find(withTenantFilter(ctx, { patientId }))
          .select("amount paidAmount discountAmount currency status items issuedAt createdAt")
          .sort({ issuedAt: -1 })
          .limit(100)
          .lean()
      : Promise.resolve([]);

    const timelineData = await Promise.all([
      appointmentsPromise,
      recordsPromise,
      filesPromise,
      invoicesPromise
    ]);
    const appointments = timelineData[0] as any[];
    const records = timelineData[1] as any[];
    const files = timelineData[2] as any[];
    const invoices = timelineData[3] as any[];
    const invoiceIds = invoices.map((invoice) => invoice._id);
    const payments = canReadFinance && invoiceIds.length
      ? await Payment.find(withTenantFilter(ctx, { invoiceId: trusted({ $in: invoiceIds }) }))
          .select("invoiceId amount method status confirmedAt createdAt")
          .sort({ createdAt: -1 })
          .limit(100)
          .lean()
      : [];

    const timeline: TimelineEvent[] = [
      { id: "registration-" + String(patient._id), type: "registration" as const, at: patient.createdAt, title: "پروندهٔ بیمار ثبت شد" },
      ...appointments.map((appointment) => ({
        id: "appointment-" + String(appointment._id),
        type: "appointment" as const,
        at: appointment.date,
        title: "نوبت " + appointment.type,
        detail: appointment.status + " · " + appointment.startTime + " تا " + appointment.endTime
      })),
      ...records.flatMap((record) => {
        const events: TimelineEvent[] = [{
          id: "visit-" + String(record._id),
          type: "visit" as const,
          at: record.createdAt,
          title: "ویزیت و ثبت پروندهٔ الکترونیکی",
          detail: record.chiefComplaint
        }];
        if (record.diagnosis?.description || record.diagnosis?.icd10) {
          events.push({
            id: "diagnosis-" + String(record._id),
            type: "diagnosis" as const,
            at: record.createdAt,
            title: "تشخیص ثبت شد",
            detail: [record.diagnosis.icd10, record.diagnosis.description].filter(Boolean).join(" · ")
          });
        }
        if (record.prescriptions?.length) {
          events.push({
            id: "prescription-" + String(record._id),
            type: "prescription" as const,
            at: record.createdAt,
            title: "نسخه ثبت شد",
            detail: record.prescriptions.map((item: { medication?: string }) => item.medication).filter(Boolean).join("، ")
          });
        }
        return events;
      }),
      ...files.map((file) => ({
        id: "file-" + String(file._id),
        type: "file" as const,
        at: file.createdAt,
        title: "فایل پزشکی بارگذاری شد",
        detail: file.originalName
      })),
      ...payments.map((payment) => ({
        id: "payment-" + String(payment._id),
        type: "payment" as const,
        at: payment.confirmedAt || payment.createdAt,
        title: "پرداخت " + payment.status,
        detail: payment.method + " · " + String(payment.amount)
      }))
    ].sort((left, right) => new Date(right.at).valueOf() - new Date(left.at).valueOf());

    return Response.json({
      patient,
      appointments: canReadAppointments ? appointments : null,
      records: canReadEmr ? records : null,
      files: canReadEmr ? files : null,
      invoices: canReadFinance ? invoices : null,
      payments: canReadFinance ? payments : null,
      latestVitals: records[0]?.vitals || null,
      timeline: timeline.slice(0, 250)
    });
  });
}
