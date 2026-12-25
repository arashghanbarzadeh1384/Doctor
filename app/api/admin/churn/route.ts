import { NextRequest } from "next/server";
import { Subscription } from "@/models/Subscription";
import { withSuperAdmin } from "@/lib/api-admin";

export async function GET(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    const cancelled = await Subscription.countDocuments({
      status: "CANCELLED",
      updatedAt: { $gte: oneMonthAgo }
    });
    const total = await Subscription.countDocuments({ status: "ACTIVE" });
    const churn = total > 0 ? (cancelled / (cancelled + total)) * 100 : 0;
    return Response.json({ churnPct: Number(churn.toFixed(2)) });
  });
}
