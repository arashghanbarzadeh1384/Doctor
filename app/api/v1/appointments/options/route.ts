import { NextRequest } from "next/server";
import { Patient } from "@/models/Patient";
import { User } from "@/models/User";
import { requireTenantContext, withPermission, withTenantFilter } from "@/lib/api";

const defaultLimit = 20;
const maxLimit = 50;

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^()|[\]{}\\]/g, "\\$&");
}

function parsePositiveInteger(value: string | null, fallback: number, maximum: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
}

export async function GET(req: NextRequest) {
  return withPermission(req, "appointment:write", async (ctx) => {
    requireTenantContext(ctx);
    const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 80) || "";
    const page = parsePositiveInteger(req.nextUrl.searchParams.get("page"), 1, 10_000);
    const limit = parsePositiveInteger(req.nextUrl.searchParams.get("limit"), defaultLimit, maxLimit);
    const doctorsPromise = User.find(withTenantFilter(ctx, { role: "DOCTOR", status: "ACTIVE" }))
      .select("name workingHours")
      .sort({ name: 1 })
      .lean();

    if (!q) {
      const doctors = await doctorsPromise;
      return Response.json({ patients: { items: [], page, limit, total: 0 }, doctors });
    }

    const patientQuery = withTenantFilter(ctx, {
      $or: [
        { firstName: new RegExp(escapeRegExp(q), "i") },
        { lastName: new RegExp(escapeRegExp(q), "i") },
        { nationalId: q }
      ]
    });
    const skip = (page - 1) * limit;
    const [patients, total, doctors] = await Promise.all([
      Patient.find(patientQuery)
        .select("firstName lastName nationalId phone")
        .sort({ firstName: 1, lastName: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Patient.countDocuments(patientQuery),
      doctorsPromise
    ]);

    return Response.json({ patients: { items: patients, page, limit, total }, doctors });
  });
}
