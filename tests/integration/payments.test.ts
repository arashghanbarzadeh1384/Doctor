import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { confirmCashPayment } from "@/lib/payments";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import { LedgerEntry } from "@/models/LedgerEntry";
import { AuditLog } from "@/models/AuditLog";
import { openTestDatabase, clearTestDatabase, closeTestDatabase } from "./database";

beforeAll(async () => openTestDatabase([Invoice, Payment, LedgerEntry, AuditLog]), 60_000);
beforeEach(clearTestDatabase);
afterAll(closeTestDatabase);

async function fixture(amount = 100) {
  const tenantId = new Types.ObjectId();
  const userId = new Types.ObjectId();
  const invoice = await Invoice.create({ tenantId, amount, currency: "IRR" });
  const payment = await Payment.create({ tenantId, invoiceId: invoice._id, amount, method: "CASH", createdBy: userId });
  return { tenantId, userId, invoice, payment, input: { tenantId: String(tenantId), userId: String(userId), paymentId: String(payment._id) } };
}

describe("real MongoDB cash payment transactions", () => {
  it("confirms exactly once under concurrent requests", async () => {
    const { input, invoice } = await fixture();
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => confirmCashPayment(input)));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    for (const result of results) {
      if (result.status === "rejected") expect(result.reason.message).toBe("PAYMENT_ALREADY_PROCESSED");
    }
    expect((await Invoice.findById(invoice._id)).paidAmount).toBe(100);
    expect(await LedgerEntry.countDocuments({ type: "PAYMENT" })).toBe(1);
    expect(await AuditLog.countDocuments({ action: "CASH_PAYMENT_CONFIRMED" })).toBe(1);
  }, 30_000);

  it("prevents two pending payments from overpaying the same invoice", async () => {
    const { input, invoice, tenantId, userId } = await fixture();
    const second = await Payment.create({ tenantId, invoiceId: invoice._id, amount: 100, method: "CASH", createdBy: userId });
    const results = await Promise.allSettled([confirmCashPayment(input), confirmCashPayment({ ...input, paymentId: String(second._id) })]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect((await Invoice.findById(invoice._id)).paidAmount).toBe(100);
    expect(await Payment.countDocuments({ status: "PENDING" })).toBe(1);
    expect(await LedgerEntry.countDocuments({})).toBe(1);
  });

  it("rolls back payment and invoice when the ledger write fails", async () => {
    const { input, invoice, payment, tenantId, userId } = await fixture();
    await LedgerEntry.create({ tenantId, invoiceId: invoice._id, paymentId: payment._id, type: "PAYMENT", amount: 100, createdBy: userId });
    await expect(confirmCashPayment(input)).rejects.toMatchObject({ code: 11000 });
    expect((await Payment.findById(payment._id)).status).toBe("PENDING");
    expect((await Invoice.findById(invoice._id)).paidAmount).toBe(0);
    expect(await AuditLog.countDocuments({})).toBe(0);
  });

  it("rejects cross-tenant access without financial writes", async () => {
    const { input, payment } = await fixture();
    await expect(confirmCashPayment({ ...input, tenantId: String(new Types.ObjectId()) })).rejects.toThrow("PAYMENT_NOT_FOUND");
    expect((await Payment.findById(payment._id)).status).toBe("PENDING");
    expect(await LedgerEntry.countDocuments({})).toBe(0);
  });

  it("does not manually confirm online payments or cancelled invoices", async () => {
    const { input, invoice, payment } = await fixture();
    await Payment.updateOne({ _id: payment._id }, { method: "ONLINE" });
    await expect(confirmCashPayment(input)).rejects.toThrow("PROVIDER_CONFIRMATION_REQUIRED");
    await Payment.updateOne({ _id: payment._id }, { method: "CASH" });
    await Invoice.updateOne({ _id: invoice._id }, { status: "CANCELLED" });
    await expect(confirmCashPayment(input)).rejects.toThrow("INVOICE_NOT_PAYABLE");
    expect(await LedgerEntry.countDocuments({})).toBe(0);
  });
});
