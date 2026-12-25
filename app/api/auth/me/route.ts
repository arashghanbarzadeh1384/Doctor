import { NextRequest } from "next/server";
import { withAuth } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";

export async function GET(req: NextRequest) {
  return withAuth(req, async (ctx) => {
    await connectToDatabase();
    const user = await (async () => {
      if (ctx.role === "SUPER_ADMIN") {
        return User.findById(ctx.userId).lean().exec() as Promise<
          ({ name: string; email: string; tenantId: string } | null)
        >;
      }
      return User.findOne({ _id: ctx.userId, tenantId: ctx.tenantId }).lean().exec() as Promise<
        ({ name: string; email: string; tenantId: string } | null)
      >;
    })();

    if (!user) {
      return Response.json({ error: "USER_NOT_FOUND" }, { status: 404 });
    }
    return Response.json({
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      role: ctx.role,
      permissions: ctx.permissions,
      name: user.name,
      email: user.email,
      tenantName: ctx.tenantId ? "active" : "platform"
    });
  });
}
