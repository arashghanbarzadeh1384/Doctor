import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission, requireTenantContext } from "@/lib/api";
import { paymentConfirmSchema } from "@/lib/validation";
import { confirmCashPayment } from "@/lib/payments";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  return withPermission(req, "finance:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const parsed = paymentConfirmSchema.safeParse(await req.json());
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    return Response.json(await confirmCashPayment({ tenantId, userId: ctx.userId, paymentId: id, providerReference: parsed.data.providerReference }));
  });
}
