import { NextRequest } from "next/server";
import { Subscription } from "@/models/Subscription";
import { withSuperAdmin } from "@/lib/api-admin";

export async function GET(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const items = await Subscription.aggregate([
      { $match: { status: "ACTIVE" } },
      {
        $group: {
          _id: null,
          arr: {
            $sum: {
              $cond: [
                { $eq: ["$billingCycle", "YEARLY"] },
                "$amount",
                { $multiply: ["$amount", 12] },
              ],
            },
          },
        },
      },
    ]);
    return new Response(JSON.stringify({ arr: items[0]?.arr || 0 }));
  });
}
