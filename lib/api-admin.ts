import { NextRequest, NextResponse } from "next/server";
import { withAuth, type AuthedContext } from "@/lib/api";

export async function withSuperAdmin(
  req: NextRequest,
  handler: (ctx: Omit<AuthedContext, "tenantId"> & { tenantId: string | null }) => Promise<Response> | Response
) {
  return withAuth(req, async (ctx) => {
    if (ctx.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    return handler(ctx);
  });
}
