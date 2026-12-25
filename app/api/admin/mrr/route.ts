import { NextRequest, NextResponse } from "next/server";
import { Subscription } from "@/models/Subscription";
import { withSuperAdmin } from "@/lib/api-admin";

export async function GET(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const today = new Date();
    const tenants = await Subscription.aggregate([
      { $match: { status: "ACTIVE" } },
      {
        $group: {
          _id: null,
          mrr: { $sum: { $cond: [{ $eq: ["$billingCycle", "MONTHLY"] }, "$amount", { $divide: ["$amount", 12] }] } },
          arr: { $sum: { $cond: [{ $eq: ["$billingCycle", "YEARLY"] }, "$amount", { $multiply: ["$amount", 12] }] } }
        }
      }
    ]);
    return NextResponse.json({
      asOf: today.toISOString(),
      mrr: tenants[0]?.mrr || 0,
      arr: tenants[0]?.arr || 0
    });
  });
}
