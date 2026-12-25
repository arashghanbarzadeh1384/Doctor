import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission, requireTenantContext, withTenantFilter } from "@/lib/api";
import { User } from "@/models/User";
import { staffUpdateSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";
import { logAuditEvent } from "@/lib/audit";
import { staffRoleFilter, staffWriteError, staffRequestBody } from "@/lib/staff";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "staff:manage", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const parsed = staffUpdateSchema.safeParse(await staffRequestBody(req));
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    const user = await User.findOneAndUpdate(
      withTenantFilter(ctx, { _id: toObjectId(id), role: staffRoleFilter() }),
      { $set: parsed.data, ...(parsed.data.role || parsed.data.status ? { $inc: { sessionVersion: 1 } } : {}) },
      { new: true, runValidators: true, projection: "name email phone role status workingHours" }
    ).catch(staffWriteError);
    if (!user) throw new AppError("STAFF_NOT_FOUND", 404);
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "STAFF_UPDATED", target: "User", targetId: id, metadata: { fields: Object.keys(parsed.data) } });
    return Response.json({ user });
  });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "staff:manage", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    if (ctx.userId === id) throw new AppError("CANNOT_DEACTIVATE_SELF", 409);
    const user = await User.findOneAndUpdate(
      withTenantFilter(ctx, { _id: toObjectId(id), role: staffRoleFilter() }),
      { $set: { status: "INACTIVE" }, $inc: { sessionVersion: 1 } },
      { new: true, projection: "name role status" }
    );
    if (!user) throw new AppError("STAFF_NOT_FOUND", 404);
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "STAFF_DEACTIVATED", target: "User", targetId: id });
    return Response.json({ user });
  });
}
