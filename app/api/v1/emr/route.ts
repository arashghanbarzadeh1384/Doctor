import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { EMR } from "@/models/EMR";
import { Appointment } from "@/models/Appointment";
import { Patient } from "@/models/Patient";
import { User } from "@/models/User";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { emrCreateSchema, emrUpdateSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";

export async function GET(req: NextRequest) {
  return withPermission(req, "emr:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const patientId = req.nextUrl.searchParams.get("patientId");
    if (!patientId) throw new AppError("MISSING_PATIENT_ID", 400);

    const timeline = await EMR.find(
      withTenantFilter(ctx, {
        patientId: toObjectId(patientId)
      })
    ).sort({ createdAt: -1 });

    return Response.json({ timeline, tenantId: toObjectId(tenantId) });
  });
}

async function assertReferences(tenantId: string, data: { patientId: string; doctorId: string; appointmentId: string }) {
  const tenantObjectId = toObjectId(tenantId);
  const [patient, doctor, appointment] = await Promise.all([
    Patient.findOne({ _id: toObjectId(data.patientId), tenantId: tenantObjectId }),
    User.findOne(
      { _id: toObjectId(data.doctorId), tenantId: tenantObjectId, role: "DOCTOR", status: "ACTIVE" },
      { _id: 1 }
    ),
    Appointment.findOne({ _id: toObjectId(data.appointmentId), tenantId: tenantObjectId })
  ]);

  if (!patient) throw new AppError("PATIENT_NOT_FOUND", 404);
  if (!doctor) throw new AppError("DOCTOR_NOT_FOUND", 404);
  if (!appointment) throw new AppError("APPOINTMENT_NOT_FOUND", 404);
}

export async function POST(req: NextRequest) {
  return withPermission(req, "emr:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const body = await req.json();
    const parsed = emrCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("INVALID_PAYLOAD", 400);
    }

    await assertReferences(tenantId, {
      patientId: parsed.data.patientId,
      doctorId: parsed.data.doctorId,
      appointmentId: parsed.data.appointmentId
    });

    const appointment = await Appointment.findOne({
      _id: toObjectId(parsed.data.appointmentId),
      tenantId: toObjectId(tenantId),
      patientId: toObjectId(parsed.data.patientId)
    });
    if (!appointment) throw new AppError("APPOINTMENT_NOT_FOUND", 404);

    const record = await EMR.create({
      tenantId: toObjectId(tenantId),
      patientId: toObjectId(parsed.data.patientId),
      doctorId: toObjectId(parsed.data.doctorId),
      appointmentId: toObjectId(parsed.data.appointmentId),
      chiefComplaint: parsed.data.chiefComplaint,
      diagnosis: {
        icd10: parsed.data.diagnosisIcd10,
        description: parsed.data.diagnosisDescription
      },
      vitals: {
        ...parsed.data.vitals
      },
      prescriptions: parsed.data.prescriptions || [],
      attachments: parsed.data.attachments || []
    });

    return Response.json({ record });
  });
}
