import { NextRequest } from "next/server";
import { trusted } from "mongoose";
import { AppError } from "@/lib/errors";
import { Invoice } from "@/models/Invoice";
import { Patient } from "@/models/Patient";
import { withPermission, withTenantFilter, requireTenantContext } from "@/lib/api";
import { invoiceCreateSchema } from "@/lib/validation";
import { createInvoiceTransaction } from "@/lib/invoices";
import { toObjectId } from "@/lib/tenant-query";

export async function GET(req: NextRequest) {
  return withPermission(req, "finance:write", async (ctx) => {
    requireTenantContext(ctx);
    const patientIdValue = req.nextUrl.searchParams.get("patientId");
    const filters = withTenantFilter(ctx, {});
    if (patientIdValue) {
      const patientId = toObjectId(patientIdValue);
      const patient = await Patient.findOne(withTenantFilter(ctx, { _id: patientId }), { _id: 1 });
      if (!patient) throw new AppError("PATIENT_NOT_FOUND", 404);
      filters.patientId = patientId;
    }
    const invoices = await Invoice.find(filters).sort({ issuedAt: -1 }).lean();
    const patientIds = [...new Set(invoices.map((invoice) => invoice.patientId ? String(invoice.patientId) : "").filter(Boolean))].map(toObjectId);
    const patients = patientIds.length
      ? await Patient.find(withTenantFilter(ctx, { _id: trusted({ $in: patientIds }) }))
          .select("firstName lastName nationalId")
          .lean()
      : [];
    const patientsById = new Map(patients.map((patient) => [String(patient._id), patient]));
    return Response.json({
      invoices: invoices.map((invoice) => ({
        ...invoice,
        patient: invoice.patientId ? patientsById.get(String(invoice.patientId)) || null : null
      }))
    });
  });
}

export async function POST(req: NextRequest) {
  return withPermission(req, "finance:write", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const body = await req.json();
    const parsed = invoiceCreateSchema.safeParse(body);
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);

    const invoice = await createInvoiceTransaction(tenantId, ctx.userId, parsed.data);

    return Response.json({ invoice });
  });
}
