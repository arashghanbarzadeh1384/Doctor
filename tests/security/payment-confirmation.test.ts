import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmCashPayment } from "@/lib/payments";

const doubles = vi.hoisted(() => ({
  session: { marker: "transaction-session" }, transaction: vi.fn(), payment: vi.fn(), invoice: vi.fn(), ledger: vi.fn(), audit: vi.fn()
}));
vi.mock("mongoose", async (importOriginal) => {
  const original = await importOriginal<typeof import("mongoose")>();
  return { ...original, default: { connection: { transaction: doubles.transaction } } };
});
vi.mock("@/models/Payment", () => ({ Payment: { findOne: doubles.payment } }));
vi.mock("@/models/Invoice", () => ({ Invoice: { findOne: doubles.invoice } }));
vi.mock("@/models/LedgerEntry", () => ({ LedgerEntry: { create: doubles.ledger } }));
vi.mock("@/lib/audit", () => ({ logAuditEvent: doubles.audit }));

const input = { tenantId: "000000000000000000000101", userId: "000000000000000000000001", paymentId: "000000000000000000000201" };
const payment = { _id: input.paymentId, invoiceId: "000000000000000000000301", status: "PENDING", method: "CASH", amount: 100, save: vi.fn(), confirmedAt: undefined as Date | undefined };
const invoice = { _id: payment.invoiceId, amount: 150, discountAmount: 0, paidAmount: 0, currency: "IRR", status: "UNPAID", save: vi.fn() };

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(payment, { status: "PENDING", method: "CASH", confirmedAt: undefined });
  Object.assign(invoice, { status: "UNPAID", paidAmount: 0 });
  doubles.transaction.mockImplementation(async (callback) => callback(doubles.session));
  doubles.payment.mockReturnValue({ session: vi.fn().mockResolvedValue(payment) });
  doubles.invoice.mockReturnValue({ session: vi.fn().mockResolvedValue(invoice) });
});

describe("payment confirmation orchestration (database mocked)", () => {
  it("passes one session to every financial write and audit", async () => {
    const result = await confirmCashPayment(input);
    expect(result.invoice.paidAmount).toBe(100);
    expect(result.invoice.status).toBe("PARTIAL");
    expect(payment.save).toHaveBeenCalledWith({ session: doubles.session });
    expect(invoice.save).toHaveBeenCalledWith({ session: doubles.session });
    expect(doubles.ledger).toHaveBeenCalledWith(expect.any(Array), { session: doubles.session });
    expect(doubles.audit).toHaveBeenCalledWith(expect.objectContaining({ tenantId: input.tenantId }), doubles.session);
    expect(String(doubles.payment.mock.calls[0][0].tenantId)).toBe(input.tenantId);
    expect(String(doubles.invoice.mock.calls[0][0].tenantId)).toBe(input.tenantId);
  });

  it.each(["CONFIRMED", "FAILED", "REFUNDED"])("rejects %s payments before writing", async (status) => {
    payment.status = status;
    await expect(confirmCashPayment(input)).rejects.toThrow("PAYMENT_ALREADY_PROCESSED");
    expect(payment.save).not.toHaveBeenCalled();
  });

  it("requires external confirmation for non-cash payments", async () => {
    payment.method = "ONLINE";
    await expect(confirmCashPayment(input)).rejects.toThrow("PROVIDER_CONFIRMATION_REQUIRED");
    expect(payment.save).not.toHaveBeenCalled();
  });

  it("rejects overpayment before writing", async () => {
    invoice.paidAmount = 100;
    await expect(confirmCashPayment(input)).rejects.toThrow("PAYMENT_EXCEEDS_OUTSTANDING");
    expect(payment.save).not.toHaveBeenCalled();
  });

  it("propagates an audit failure to the transaction for rollback", async () => {
    doubles.audit.mockRejectedValue(new Error("audit unavailable"));
    await expect(confirmCashPayment(input)).rejects.toThrow("audit unavailable");
  });
});
