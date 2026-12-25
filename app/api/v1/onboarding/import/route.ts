import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { requireTenantContext, withPermission } from "@/lib/api";
import { patientCreateSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";
import { enforceTenantFeature, withTenantQuotaTransaction } from "@/lib/plan-limits";
import { Patient } from "@/models/Patient";
import { Tenant } from "@/models/Tenant";
import { logAuditEvent } from "@/lib/audit";
import { parsePatientCsv } from "@/lib/patient-csv";

const maxFileBytes = 2 * 1024 * 1024;
const maxRows = 500;

export async function POST(req: NextRequest) {
  return withPermission(req, "onboarding:manage", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    await enforceTenantFeature(tenantId, "patientImport");
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > maxFileBytes) {
      throw new AppError("CSV_FILE_INVALID", 400);
    }
    const source = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()).replace(/^\uFEFF/, "");
    const rows = parsePatientCsv(source);
    if (rows.length < 2) throw new AppError("CSV_HEADER_OR_ROWS_MISSING", 400);
    if (rows.length - 1 > maxRows) throw new AppError("CSV_ROW_LIMIT_EXCEEDED", 413);
    const headers = rows[0].map((header) => header.trim().toLowerCase());
    const requiredHeaders = ["nationalid", "firstname", "lastname", "phone"];
    if (requiredHeaders.some((header) => !headers.includes(header))) throw new AppError("CSV_REQUIRED_HEADERS_MISSING", 400);
    const positions = Object.fromEntries(headers.map((header, index) => [header, index]));
    const tenantObjectId = toObjectId(tenantId);
    const seen = new Set<string>();
    const candidates: Array<Record<string, unknown>> = [];
    const errors: Array<{ row: number; code: string }> = [];
    const duplicates: number[] = [];

    rows.slice(1).forEach((values, index) => {
      const rowNumber = index + 2;
      const nationalId = values[positions.nationalid] || "";
      if (seen.has(nationalId)) { duplicates.push(rowNumber); return; }
      seen.add(nationalId);
      const raw: Record<string, unknown> = {
        nationalId,
        firstName: values[positions.firstname] || "",
        lastName: values[positions.lastname] || "",
        phone: values[positions.phone] || ""
      };
      if (positions.gender !== undefined && values[positions.gender]) raw.gender = values[positions.gender].toUpperCase();
      if (positions.birthdate !== undefined && values[positions.birthdate]) {
        const date = new Date(values[positions.birthdate]);
        if (Number.isNaN(date.valueOf())) { errors.push({ row: rowNumber, code: "INVALID_BIRTH_DATE" }); return; }
        raw.birthDate = date.toISOString();
      }
      const parsed = patientCreateSchema.safeParse(raw);
      if (!parsed.success) { errors.push({ row: rowNumber, code: "INVALID_PATIENT_ROW" }); return; }
      candidates.push({ ...parsed.data, tenantId: tenantObjectId, birthDate: parsed.data.birthDate ? new Date(parsed.data.birthDate) : undefined });
    });

    const candidateIds = candidates.map((candidate) => candidate.nationalId);
    const existing = candidateIds.length
      ? await Patient.find({ tenantId: tenantObjectId, nationalId: { $in: candidateIds } }).select("nationalId").lean()
      : [];
    const existingIds = new Set(existing.map((patient) => patient.nationalId));
    const insertable = candidates.filter((candidate) => !existingIds.has(String(candidate.nationalId)));
    const duplicateCount = duplicates.length + candidates.length - insertable.length;
    const importSummary = { imported: insertable.length, duplicates: duplicateCount, rejected: errors.length };
    const tenant = await withTenantQuotaTransaction(
      tenantId,
      "patients",
      insertable.length,
      (session) => Patient.countDocuments({ tenantId: tenantObjectId }).session(session),
      async (session) => {
        if (insertable.length) await Patient.insertMany(insertable, { ordered: true, session });
        return Tenant.findByIdAndUpdate(tenantObjectId, { $set: { "onboarding.importSummary": importSummary } }, { new: true, session }).select("onboarding");
      }
    );
    if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "ONBOARDING_PATIENTS_IMPORTED", target: "Tenant", targetId: tenantId, metadata: importSummary });
    return Response.json({ importSummary, rowErrors: errors, duplicateRows: duplicates });
  });
}
