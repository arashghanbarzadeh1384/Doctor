import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission, requireTenantContext, withTenantFilter } from "@/lib/api";
import { toObjectId } from "@/lib/tenant-query";
import { readMedicalFile, removeMedicalFile } from "@/lib/file-storage";
import { MedicalFile } from "@/models/MedicalFile";
import { logAuditEvent } from "@/lib/audit";

type Params = { params: Promise<{ id: string }> };

function dispositionName(value: string) {
  return `attachment; filename="document"; filename*=UTF-8''${encodeURIComponent(value).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}

export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "emr:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const record = await MedicalFile.findOne(withTenantFilter(ctx, { _id: toObjectId(id), status: "ACTIVE" }));
    if (!record) throw new AppError("FILE_NOT_FOUND", 404);
    const content = await readMedicalFile(record.storageKey);
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "MEDICAL_FILE_DOWNLOADED", target: "MedicalFile", targetId: String(record._id) });
    return new Response(content, { headers: { "Content-Type": record.mimeType, "Content-Length": String(content.length), "Content-Disposition": dispositionName(record.originalName), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
  });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "emr:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const record = await MedicalFile.findOne(withTenantFilter(ctx, { _id: toObjectId(id), status: "ACTIVE" }));
    if (!record) throw new AppError("FILE_NOT_FOUND", 404);
    await removeMedicalFile(record.storageKey);
    record.status = "DELETED";
    await record.save();
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "MEDICAL_FILE_DELETED", target: "MedicalFile", targetId: String(record._id) });
    return Response.json({ ok: true });
  });
}
