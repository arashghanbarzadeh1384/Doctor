import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { EMR } from "@/models/EMR";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { emrUpdateSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(_req, "emr:write", async (ctx) => {
    requireTenantContext(ctx);
    const record = await EMR.findOne(
      withTenantFilter(ctx, {
        _id: toObjectId(id)
      })
    );
    if (!record) throw new AppError("RECORD_NOT_FOUND", 404);
    return Response.json({ record });
  });
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "emr:write", async (ctx) => {
    requireTenantContext(ctx);
    const body = await req.json();
    const parsed = emrUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("INVALID_PAYLOAD", 400);
    }

    const record = await EMR.findOneAndUpdate(
      withTenantFilter(ctx, {
        _id: toObjectId(id)
      }),
      {
        $set: {
          ...(parsed.data.chiefComplaint !== undefined ? { chiefComplaint: parsed.data.chiefComplaint } : {}),
          ...(parsed.data.diagnosisIcd10 !== undefined || parsed.data.diagnosisDescription !== undefined
            ? {
                diagnosis: {
                  icd10: parsed.data.diagnosisIcd10,
                  description: parsed.data.diagnosisDescription
                }
              }
            : {}),
          ...(parsed.data.vitals ? { vitals: parsed.data.vitals } : {}),
          ...(parsed.data.prescriptions ? { prescriptions: parsed.data.prescriptions } : {}),
          ...(parsed.data.attachments ? { attachments: parsed.data.attachments } : {})
        }
      },
      { new: true }
    );

    if (!record) throw new AppError("RECORD_NOT_FOUND", 404);
    return Response.json({ record });
  });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(_req, "emr:write", async (ctx) => {
    requireTenantContext(ctx);
    const removed = await EMR.deleteOne(
      withTenantFilter(ctx, {
        _id: toObjectId(id)
      })
    );
    if (removed.deletedCount === 0) throw new AppError("RECORD_NOT_FOUND", 404);
    return Response.json({ ok: true });
  });
}
