import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission, requireTenantContext } from "@/lib/api";
import { toObjectId } from "@/lib/tenant-query";
import { persistMedicalFile, removeMedicalFile } from "@/lib/file-storage";
import { MedicalFile } from "@/models/MedicalFile";
import { Patient } from "@/models/Patient";
import { EMR } from "@/models/EMR";
import { logAuditEvent } from "@/lib/audit";
import { withTenantQuotaTransaction } from "@/lib/plan-limits";

export async function POST(req: NextRequest) {
  return withPermission(req, "emr:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const form = await req.formData();
    const file = form.get("file");
    const patientId = form.get("patientId");
    const emrId = form.get("emrId");
    if (!(file instanceof File) || typeof patientId !== "string") {
      throw new AppError("INVALID_FILE_PAYLOAD", 400);
    }

    const tenantObjectId = toObjectId(tenantId);
    const patient = await Patient.findOne({ _id: toObjectId(patientId), tenantId: tenantObjectId }, { _id: 1 });
    if (!patient) throw new AppError("PATIENT_NOT_FOUND", 404);
    if (typeof emrId === "string") {
      const emr = await EMR.findOne({ _id: toObjectId(emrId), tenantId: tenantObjectId, patientId: patient._id }, { _id: 1 });
      if (!emr) throw new AppError("RECORD_NOT_FOUND", 404);
    }
    const stored = await persistMedicalFile(tenantId, file);
    let record;
    try {
      record = await withTenantQuotaTransaction(
        tenantId,
        "storageBytes",
        file.size,
        async (session) => {
          const usage = await MedicalFile.aggregate<{ total: number }>([
            { $match: { tenantId: tenantObjectId, status: "ACTIVE" } },
            { $group: { _id: null, total: { $sum: "$size" } } }
          ]).session(session);
          return usage[0]?.total || 0;
        },
        (session) => MedicalFile.create([{
          tenantId: tenantObjectId,
          patientId: patient._id,
          emrId: typeof emrId === "string" ? toObjectId(emrId) : undefined,
          uploadedBy: toObjectId(ctx.userId),
          originalName: stored.originalName,
          storageKey: stored.storageKey,
          mimeType: file.type,
          size: file.size
        }], { session }).then(([created]) => created)
      );
    } catch (error) {
      await removeMedicalFile(stored.storageKey);
      throw error;
    }
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "MEDICAL_FILE_UPLOADED", target: "MedicalFile", targetId: String(record._id) });
    return Response.json({ file: { id: String(record._id), name: record.originalName, mimeType: record.mimeType, size: record.size } }, { status: 201 });
  });
}
