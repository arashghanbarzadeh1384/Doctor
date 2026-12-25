import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission, requireTenantContext, withTenantFilter } from "@/lib/api";
import { User } from "@/models/User";
import { staffCreateSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/auth";
import { toObjectId } from "@/lib/tenant-query";
import { logAuditEvent } from "@/lib/audit";
import { staffRoleFilter, staffWriteError, staffRequestBody } from "@/lib/staff";
import { withTenantQuotaTransaction } from "@/lib/plan-limits";
import mongoose, { trusted } from "mongoose";

export async function GET(req: NextRequest) {
  return withPermission(req, "staff:manage", async (ctx) => {
    requireTenantContext(ctx);
    const users = await User.find(withTenantFilter(ctx, { role: trusted({ $in: ["DOCTOR", "RECEPTIONIST", "ACCOUNTANT"] }) }))
      .select("name email phone role status workingHours createdAt")
      .sort({ name: 1 })
      .lean();
    return Response.json({ users });
  });
}

export async function POST(req: NextRequest) {
  return withPermission(req, "staff:manage", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const parsed = staffCreateSchema.safeParse(await staffRequestBody(req));
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    const tenantObjectId = toObjectId(tenantId);
    const existing = await User.findOne(withTenantFilter(ctx, { email: parsed.data.email.toLowerCase() }), { _id: 1 });
    if (existing) throw new AppError("STAFF_EMAIL_EXISTS", 409);
    const passwordHash = await hashPassword(parsed.data.password);
    const [user] = await withTenantQuotaTransaction(
      tenantId,
      "users",
      1,
      (session) => User.countDocuments({ tenantId: tenantObjectId, role: trusted({ $in: ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST", "ACCOUNTANT"] }) }).session(session),
      async (session) => User.create([{
        tenantId: tenantObjectId,
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        phone: parsed.data.phone,
        passwordHash,
        role: parsed.data.role,
        workingHours: parsed.data.workingHours,
        permissions: []
      }], { session })
    ).catch(staffWriteError);
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "STAFF_CREATED", target: "User", targetId: String(user._id) });
    return Response.json({ user: { id: String(user._id), name: user.name, email: user.email, role: user.role, status: user.status, workingHours: user.workingHours } }, { status: 201 });
  });
}
