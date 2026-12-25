import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { Subscription } from "@/models/Subscription";
import { withSuperAdmin } from "@/lib/api-admin";
import { toObjectId } from "@/lib/tenant-query";
import { subscriptionStatusSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const tenantId = req.nextUrl.searchParams.get("tenantId");
    const query = tenantId ? { tenantId: toObjectId(tenantId) } : {};
    const rawPage = Number(req.nextUrl.searchParams.get("page") || 1);
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") || 50);
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 50;

    const [subscriptions, total] = await Promise.all([
      Subscription.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Subscription.countDocuments(query)
    ]);

    return Response.json({ subscriptions, page, limit, total });
  });
}

export async function PATCH(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const body = await req.json();
    if (typeof body.id !== "string" || !body.id) throw new AppError("INVALID_PAYLOAD", 400);
    const parsed = subscriptionStatusSchema.safeParse({ status: body.status });
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    const updated = await Subscription.findOneAndUpdate(
      { _id: toObjectId(body.id) },
      { status: parsed.data.status },
      { new: true, runValidators: true }
    );
    if (!updated) throw new AppError("SUBSCRIPTION_NOT_FOUND", 404);
    return Response.json({ subscription: updated });
  });
}
