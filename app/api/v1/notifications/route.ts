import { NextRequest } from "next/server";
import { trusted } from "mongoose";
import { withAuth, requireTenantContext, withTenantFilter } from "@/lib/api";
import { Notification } from "@/models/Notification";

export async function GET(req: NextRequest) {
  return withAuth(req, async (ctx) => {
    requireTenantContext(ctx);
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") || 20);
    const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 20;
    const filter = withTenantFilter(ctx, { userId: ctx.userId, channel: "IN_APP" });
    const [items, unreadCount] = await Promise.all([
      Notification.find(filter).select("_id payload status sentAt createdAt readAt").sort({ createdAt: -1 }).limit(limit).lean(),
      Notification.countDocuments({ ...filter, readAt: trusted({ $exists: false }) })
    ]);
    const notifications = items.map((item) => {
      const payload = item.payload && typeof item.payload === "object" ? item.payload as Record<string, unknown> : {};
      const href = typeof payload.href === "string" && payload.href.startsWith("/dashboard/") ? payload.href : "/dashboard";
      return {
        id: String(item._id),
        title: typeof payload.title === "string" ? payload.title.slice(0, 160) : "اعلان جدید",
        body: typeof payload.body === "string" ? payload.body.slice(0, 500) : "",
        href,
        createdAt: item.createdAt,
        read: Boolean(item.readAt)
      };
    });
    return Response.json({ notifications, unreadCount });
  });
}
