import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission, requireTenantContext, withTenantFilter } from "@/lib/api";
import { paymentCreateSchema } from "@/lib/validation";
import { toObjectId } from "@/lib/tenant-query";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import { logAuditEvent } from "@/lib/audit";

export async function GET(req: NextRequest) {
  return withPermission(req, "finance:write", async (ctx) => {
    requireTenantContext(ctx);
    const payments = await Payment.find(withTenantFilter(ctx, {})).sort({ createdAt: -1 }).lean();
    return Response.json({ payments });
  });
}

export async function POST(req: NextRequest) {
  return withPermission(req, "finance:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const parsed = paymentCreateSchema.safeParse(await req.json());
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    const invoice = await Invoice.findOne(withTenantFilter(ctx, { _id: toObjectId(parsed.data.invoiceId) }));
    if (!invoice) throw new AppError("INVOICE_NOT_FOUND", 404);
    if (!["UNPAID", "PARTIAL"].includes(invoice.status)) throw new AppError("INVOICE_NOT_PAYABLE", 409);
    const outstanding = invoice.amount - invoice.discountAmount - invoice.paidAmount;
    if (parsed.data.amount > outstanding) throw new AppError("PAYMENT_EXCEEDS_OUTSTANDING", 409);
    const payment = await Payment.create({
      tenantId: toObjectId(tenantId), invoiceId: invoice._id, amount: parsed.data.amount, method: parsed.data.method,
      providerReference: parsed.data.providerReference, createdBy: toObjectId(ctx.userId)
    });
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "PAYMENT_CREATED", target: "Payment", targetId: String(payment._id) });
    return Response.json({ payment }, { status: 201 });
  });
}
