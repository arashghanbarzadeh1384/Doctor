import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withAuth, requireTenantContext, withTenantFilter } from "@/lib/api";
import { toObjectId } from "@/lib/tenant-query";
import { Notification } from "@/models/Notification";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withAuth(req, async (ctx) => {
    requireTenantContext(ctx);
    const notification = await Notification.findOneAndUpdate(
      withTenantFilter(ctx, { _id: toObjectId(id), userId: ctx.userId, channel: "IN_APP" }),
      { $set: { readAt: new Date() } },
      { new: true }
    ).select("_id readAt");
    if (!notification) throw new AppError("NOTIFICATION_NOT_FOUND", 404);
    return Response.json({ id: String(notification._id), read: true });
  });
}
