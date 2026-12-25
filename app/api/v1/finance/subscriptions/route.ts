import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { Subscription } from "@/models/Subscription";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { subscriptionCreateSchema, subscriptionStatusSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";

const allowedSortFields = new Set(["createdAt", "currentPeriodEnd", "amount"]);

type StatusPayload = { id: string; status: string };

export async function GET(req: NextRequest) {
  return withPermission(req, "billing:manage", async (ctx) => {
    requireTenantContext(ctx);

    const page = Number(req.nextUrl.searchParams.get("page") || 1);
    const limit = Math.min(Number(req.nextUrl.searchParams.get("limit") || 50), 200);
    const sortField = req.nextUrl.searchParams.get("sort") || "createdAt";
    const direction = req.nextUrl.searchParams.get("dir") === "asc" ? 1 : -1;

    const sort: Record<string, 1 | -1> = {
      [allowedSortFields.has(sortField) ? sortField : "createdAt"]: direction
    };

    const [items, total] = await Promise.all([
      Subscription.find(withTenantFilter(ctx, {})).sort(sort).skip((page - 1) * limit).limit(limit),
      Subscription.countDocuments(withTenantFilter(ctx, {}))
    ]);

    return Response.json({ items, page, limit, total });
  });
}

export async function POST(req: NextRequest) {
  return withPermission(req, "billing:manage", async (ctx) => {
    requireTenantContext(ctx);
    const tenantId = toObjectId(ctx.tenantId!);
    const parsed = subscriptionCreateSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new AppError("INVALID_PAYLOAD", 400);
    }

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(now.getMonth() + (parsed.data.billingCycle === "MONTHLY" ? 1 : 12));

    const subscription = await Subscription.create({
      tenantId,
      planId: parsed.data.planId,
      amount: parsed.data.amount,
      billingCycle: parsed.data.billingCycle,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd
    });

    return Response.json({ subscription });
  });
}

export async function PATCH(req: NextRequest) {
  return withPermission(req, "billing:manage", async (ctx) => {
    requireTenantContext(ctx);
    const body = await req.json() as StatusPayload;
    if (!body.id) throw new AppError("INVALID_PAYLOAD", 400);
    const parsed = subscriptionStatusSchema.safeParse({ status: body.status });
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);

    const updated = await Subscription.findOneAndUpdate(
      withTenantFilter(ctx, {
        _id: toObjectId(body.id)
      }),
      { status: parsed.data.status },
      { new: true }
    );

    if (!updated) throw new AppError("SUBSCRIPTION_NOT_FOUND", 404);
    return Response.json({ subscription: updated });
  });
}
