import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { Appointment } from "@/models/Appointment";
import { Patient } from "@/models/Patient";
import { User } from "@/models/User";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { toObjectId } from "@/lib/tenant-query";
import { appointmentCreateSchema, appointmentUpdateSchema } from "@/lib/validation";
import { trusted, Types } from "mongoose";
import { Tenant } from "@/models/Tenant";
import { appointmentSlotReservation } from "@/lib/appointment-slots";
import { createInAppNotification } from "@/lib/in-app-notifications";

function normalizeTimeRange(startTime: string, endTime: string) {
  if (startTime >= endTime) {
    throw new AppError("INVALID_TIME_RANGE", 400);
  }
}

async function assertTenantRecordOwnership(ctxTenantId: string, patientId: string, doctorId: string) {
  const tenantObjectId = toObjectId(ctxTenantId);
  const [patient, doctor] = await Promise.all([
    Patient.findOne({ _id: toObjectId(patientId), tenantId: tenantObjectId }),
    User.findOne(
      {
        _id: toObjectId(doctorId),
        tenantId: tenantObjectId,
        role: "DOCTOR",
        status: "ACTIVE"
      },
      { _id: 1 }
    )
  ]);

  if (!patient) throw new AppError("PATIENT_NOT_FOUND", 404);
  if (!doctor) throw new AppError("WORKSPACE_DOCTOR_NOT_CONFIGURED", 409);
}

async function resolveWorkspaceDoctorId(tenantId: string, userId: string, role: string) {
  const tenant = await Tenant.findById(toObjectId(tenantId))
    .select("ownerId")
    .lean<{ ownerId?: Types.ObjectId | null } | null>();
  const doctorId = tenant?.ownerId
    ? String(tenant.ownerId)
    : ["DOCTOR", "CLINIC_OWNER"].includes(role)
      ? userId
      : null;
  if (!doctorId) throw new AppError("WORKSPACE_DOCTOR_NOT_CONFIGURED", 409);
  return doctorId;
}

async function assertNoOverlap(params: {
  tenantId: Types.ObjectId;
  doctorId: Types.ObjectId;
  date: Date;
  startTime: string;
  endTime: string;
  excludeAppointmentId?: Types.ObjectId;
}) {
  const existing = await Appointment.findOne({
    tenantId: params.tenantId,
    doctorId: params.doctorId,
    date: params.date,
    status: trusted({ $ne: "CANCELLED" }),
    startTime: trusted({ $lt: params.endTime }),
    endTime: trusted({ $gt: params.startTime }),
    ...(params.excludeAppointmentId ? { _id: trusted({ $ne: params.excludeAppointmentId }) } : {})
  });
  if (existing) {
    throw new AppError("APPOINTMENT_CONFLICT", 409);
  }
}

export async function GET(req: NextRequest) {
  return withPermission(req, "appointment:write", async (ctx) => {
    requireTenantContext(ctx);
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");
    const patientId = req.nextUrl.searchParams.get("patientId");
    const filters: Record<string, unknown> = withTenantFilter(ctx, {});

    if (patientId) {
      filters.patientId = toObjectId(patientId);
    }

    if (from || to) {
      const fromDate = from ? new Date(from) : new Date(0);
      const toDate = to ? new Date(to) : new Date(8640000000000000);
      if (Number.isNaN(fromDate.valueOf()) || Number.isNaN(toDate.valueOf())) {
        throw new AppError("INVALID_DATE", 400);
      }
      filters.date = trusted({
        $gte: fromDate,
        $lte: toDate
      });
    }

    const appointments = await Appointment.find(filters).sort({ date: 1, startTime: 1 });
    const patientIds = [...new Set(appointments.map((appointment) => String(appointment.patientId)))];
    const patients = await Patient.find(withTenantFilter(ctx, { _id: trusted({ $in: patientIds }) }))
      .select("firstName lastName nationalId")
      .lean();
    const patientsById = new Map(patients.map((patient) => [String(patient._id), patient]));
    const items = appointments.map((appointment) => ({
      ...appointment.toObject(),
      patient: patientsById.get(String(appointment.patientId)) ?? null
    }));
    return Response.json({ items });
  });
}

export async function POST(req: NextRequest) {
  return withPermission(req, "appointment:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const body = await req.json();
    const parsed = appointmentCreateSchema.safeParse(body);
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);

    normalizeTimeRange(parsed.data.startTime, parsed.data.endTime);
    const doctorIdValue = await resolveWorkspaceDoctorId(tenantId, ctx.userId, ctx.role);
    await assertTenantRecordOwnership(tenantId, parsed.data.patientId, doctorIdValue);

    const tenantObjectId = toObjectId(tenantId);
    const date = new Date(parsed.data.date);
    if (Number.isNaN(date.valueOf())) {
      throw new AppError("INVALID_DATE", 400);
    }

    const doctorId = toObjectId(doctorIdValue);
    const patientId = toObjectId(parsed.data.patientId);

    await assertNoOverlap({
      tenantId: tenantObjectId,
      doctorId,
      date,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime
    });

    const reservation = appointmentSlotReservation(date, parsed.data.startTime, parsed.data.endTime);
    let created;
    try {
      [created] = await Appointment.create([
        {
          tenantId: tenantObjectId,
          patientId,
          doctorId,
          date,
          ...reservation,
          startTime: parsed.data.startTime,
          endTime: parsed.data.endTime,
          type: parsed.data.type,
          notes: parsed.data.notes
        }
      ]);
    } catch (error: unknown) {
      if (typeof error === "object" && error && "code" in error && error.code === 11000) {
        throw new AppError("APPOINTMENT_CONFLICT", 409);
      }
      throw error;
    }

    if (String(doctorId) !== ctx.userId) {
      try {
        await createInAppNotification({
          tenantId,
          userId: String(doctorId),
          key: "appointment-created:" + String(created._id) + ":" + String(doctorId),
          title: "نوبت جدید برای شما ثبت شد",
          body: "برای مشاهدهٔ جزئیات به فهرست نوبت‌ها بروید.",
          href: "/dashboard/appointments"
        });
      } catch {
        console.error("Could not create appointment in-app notification");
      }
    }

    return Response.json({ appointment: created });
  });
}
