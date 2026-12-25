import { NextRequest } from "next/server";
import { trusted } from "mongoose";
import { patientCreateSchema, patientListQuerySchema, patientUpdateSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";
import { Patient } from "@/models/Patient";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { toObjectId } from "@/lib/tenant-query";
import { withTenantQuotaTransaction } from "@/lib/plan-limits";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(req: NextRequest) {
  return withPermission(req, "patient:read", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const queryParams = patientListQuerySchema.parse({
      q: req.nextUrl.searchParams.get("q") || undefined,
      page: req.nextUrl.searchParams.get("page") || 1,
      limit: req.nextUrl.searchParams.get("limit") || 50
    });

    const baseQuery = withTenantFilter(ctx, {});
    const filters: Record<string, unknown> = {
      ...baseQuery,
      ...(ctx.role === "PATIENT"
        ? ctx.patientId
          ? { _id: toObjectId(ctx.patientId) }
          : (() => { throw new AppError("PATIENT_PROFILE_NOT_LINKED", 403); })()
        : {}),
      ...(queryParams.q
        ? {
            $or: [
              { firstName: trusted({ $regex: escapeRegExp(queryParams.q), $options: "i" }) },
              { lastName: trusted({ $regex: escapeRegExp(queryParams.q), $options: "i" }) },
              { nationalId: queryParams.q }
            ]
          }
        : {})
    };

    const skip = (queryParams.page - 1) * queryParams.limit;
    const [patients, total] = await Promise.all([
      Patient.find(filters)
        .skip(skip)
        .limit(queryParams.limit)
        .sort({ createdAt: -1 })
        .lean(),
      Patient.countDocuments(filters)
    ]);

    return Response.json({
      patients,
      page: queryParams.page,
      limit: queryParams.limit,
      total
    });
  });
}

export async function POST(req: NextRequest) {
  return withPermission(req, "patient:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const body = await req.json();
    const parsed = patientCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("INVALID_PAYLOAD", 400);
    }
    const tenantObjectId = toObjectId(tenantId);
    const [patient] = await withTenantQuotaTransaction(
      tenantId,
      "patients",
      1,
      (session) => Patient.countDocuments({ tenantId: tenantObjectId }).session(session),
      async (session) => Patient.create([{
        ...parsed.data,
        tenantId: tenantObjectId,
        birthDate: parsed.data.birthDate ? new Date(parsed.data.birthDate) : undefined
      }], { session })
    );
    return Response.json({ patient });
  });
}
