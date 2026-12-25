import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { Patient } from "@/models/Patient";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { patientUpdateSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";

const allowedUpdateFields = new Set(["firstName", "lastName", "phone", "gender", "birthDate", "emergencyContact", "medicalHistory"]);

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(_req, "patient:read", async (ctx) => {
    requireTenantContext(ctx);
    if (ctx.role === "PATIENT" && (!ctx.patientId || ctx.patientId !== id)) {
      throw new AppError("FORBIDDEN", 403);
    }
    const record = await Patient.findOne(
      withTenantFilter(ctx, {
        _id: toObjectId(id)
      })
    );

    if (!record) {
      throw new AppError("PATIENT_NOT_FOUND", 404);
    }

    return Response.json({ patient: record });
  });
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "patient:write", async (ctx) => {
    requireTenantContext(ctx);
    const body = await req.json();
    const parsed = patientUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("INVALID_PAYLOAD", 400);
    }

    const updatePayload: Record<string, unknown> = {};
    for (const key of Object.keys(parsed.data) as Array<keyof typeof parsed.data>) {
      if (!allowedUpdateFields.has(key)) continue;
      if (key === "birthDate" && parsed.data.birthDate) {
        updatePayload[key] = new Date(parsed.data.birthDate);
        continue;
      }
      updatePayload[key] = parsed.data[key];
    }

    const updated = await Patient.findOneAndUpdate(
      withTenantFilter(ctx, {
        _id: toObjectId(id)
      }),
      { $set: updatePayload },
      { new: true }
    );

    if (!updated) {
      throw new AppError("PATIENT_NOT_FOUND", 404);
    }

    return Response.json({ patient: updated });
  });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(_req, "patient:write", async (ctx) => {
    requireTenantContext(ctx);
    const result = await Patient.deleteOne(
      withTenantFilter(ctx, {
        _id: toObjectId(id)
      })
    );

    if (result.deletedCount === 0) {
      throw new AppError("PATIENT_NOT_FOUND", 404);
    }

    return Response.json({ ok: true });
  });
}
