import { NextRequest } from "next/server";
import { AuditLog } from "@/models/AuditLog";
import { withSuperAdmin } from "@/lib/api-admin";
import { toObjectId } from "@/lib/tenant-query";

export async function GET(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const rawPage = Number(req.nextUrl.searchParams.get("page") || 1);
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") || 100);
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 200) : 100;
    const action = req.nextUrl.searchParams.get("action")?.trim().slice(0, 120);
    const rawTenantId = req.nextUrl.searchParams.get("tenantId");
    const tenantId = rawTenantId ? String(toObjectId(rawTenantId)) : undefined;

    const filter: Record<string, string> = {};
    if (action) filter.action = action;
    if (tenantId) filter.tenantId = tenantId;

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(filter)
    ]);

    return Response.json({ logs, page, limit, total });
  });
}
