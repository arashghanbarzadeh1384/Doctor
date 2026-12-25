import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { Appointment } from "@/models/Appointment";
import { Patient } from "@/models/Patient";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { appointmentUpdateSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";
import { trusted, Types } from "mongoose";
import { appointmentSlotReservation } from "@/lib/appointment-slots";

type Params = { params: Promise<{ id: string }> };

async function assertTenantRecordOwnership(ctxTenantId: string, patientId?: string) {
  const tenantObjectId = toObjectId(ctxTenantId);
  if (patientId) {
    const patient = await Patient.findOne({ _id: toObjectId(patientId), tenantId: tenantObjectId }, { _id: 1 });
    if (!patient) throw new AppError("PATIENT_NOT_FOUND", 404);
  }
}

async function assertNoOverlap({
  tenantId,
  appointmentId,
  doctorId,
  date,
  startTime,
  endTime
}: {
  tenantId: Types.ObjectId;
  appointmentId: Types.ObjectId;
  doctorId: Types.ObjectId;
  date: Date;
  startTime: string;
  endTime: string;
}) {
  const existing = await Appointment.findOne({
    tenantId,
    doctorId,
    _id: trusted({ $ne: appointmentId }),
    date,
    status: trusted({ $ne: "CANCELLED" }),
    startTime: trusted({ $lt: endTime }),
    endTime: trusted({ $gt: startTime })
  });
  if (existing) {
    throw new AppError("APPOINTMENT_CONFLICT", 409);
  }
}

function normalizeTimeRange(startTime?: string, endTime?: string) {
  if (startTime && endTime && startTime >= endTime) {
    throw new AppError("INVALID_TIME_RANGE", 400);
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "appointment:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const body = await req.json();
    const parsed = appointmentUpdateSchema.safeParse(body);
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);

    const parsedDate = parsed.data.date ? new Date(parsed.data.date) : undefined;
    if (parsedDate && Number.isNaN(parsedDate.valueOf())) throw new AppError("INVALID_DATE", 400);

    normalizeTimeRange(parsed.data.startTime, parsed.data.endTime);
    await assertTenantRecordOwnership(tenantId, parsed.data.patientId);

    const appointmentId = toObjectId(id);
    const tenantObjectId = toObjectId(tenantId);
    const current = await Appointment.findOne(withTenantFilter(ctx, { _id: appointmentId }), { date: 1, startTime: 1, endTime: 1, doctorId: 1, status: 1 });
    if (!current) throw new AppError("APPOINTMENT_NOT_FOUND", 404);

    const doctorId = toObjectId(String(current.doctorId));
    const date = parsedDate || new Date(current.date);
    const startTime = parsed.data.startTime ?? current.startTime;
    const endTime = parsed.data.endTime ?? current.endTime;
    const nextStatus = parsed.data.status ?? current.status;
    if (nextStatus !== "CANCELLED") {
      await assertNoOverlap({
        tenantId: tenantObjectId,
        appointmentId,
        doctorId,
        date,
        startTime,
        endTime
      });
    }

    const updatePayload: Record<string, unknown> = {
      ...parsed.data,
      ...(parsed.data.date ? { date: parsedDate } : {}),
      ...(nextStatus === "CANCELLED" ? { slotKeys: [] } : appointmentSlotReservation(date, startTime, endTime))
    };

    let record;
    try {
      record = await Appointment.findOneAndUpdate(
        withTenantFilter(ctx, {
          _id: appointmentId
        }),
        { $set: updatePayload },
        { new: true }
      );
    } catch (error: unknown) {
      if (typeof error === "object" && error && "code" in error && error.code === 11000) {
        throw new AppError("APPOINTMENT_CONFLICT", 409);
      }
      throw error;
    }

    if (!record) throw new AppError("APPOINTMENT_NOT_FOUND", 404);
    return Response.json({ appointment: record });
  });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(_req, "appointment:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const result = await Appointment.deleteOne(withTenantFilter(ctx, { _id: toObjectId(id) }));
    if (result.deletedCount === 0) throw new AppError("APPOINTMENT_NOT_FOUND", 404);
    return Response.json({ ok: true });
  });
}
