import { describe, expect, it } from "vitest";
import { getUserFriendlyErrorMessage, genericUserErrorMessage } from "@/lib/error-messages";

describe("user-facing error normalization", () => {
  it.each([
    ["PAYMENT_EXCEEDS_OUTSTANDING", "مبلغ پرداختی نمی‌تواند بیشتر از ماندهٔ بدهی باشد. لطفاً مبلغ واردشده را بررسی کنید."],
    ["INTERVAL_INVALID", "بازهٔ زمانی واردشده معتبر نیست. لطفاً ساعت شروع و پایان را بررسی کنید."],
    ["INVALID_DATE", "تاریخ واردشده صحیح نیست. لطفاً تاریخ را بررسی کنید."],
    ["INVALID_AMOUNT", "مبلغ واردشده صحیح نیست. لطفاً یک مبلغ معتبر وارد کنید."],
    ["UNAUTHORIZED", "برای ادامه، دوباره وارد حساب کاربری خود شوید."],
    ["FORBIDDEN", "شما اجازهٔ انجام این عملیات را ندارید."],
    ["INTERNAL_SERVER_ERROR", "در پردازش درخواست مشکلی پیش آمد. لطفاً دوباره تلاش کنید."]
  ])("maps %s to Persian without leaking its code", (code, message) => {
    const safeMessage = getUserFriendlyErrorMessage(code);
    expect(safeMessage).toBe(message);
    expect(safeMessage).not.toContain(code);
  });

  it("supports nested API error response formats", () => {
    expect(getUserFriendlyErrorMessage({ error: { code: "INVOICE_NOT_FOUND" } })).toBe("فاکتور موردنظر پیدا نشد.");
    expect(getUserFriendlyErrorMessage({ code: "INVALID_DATE", message: "Internal details" })).toContain("تاریخ");
  });

  it("maps unknown and infrastructure errors to a safe generic message", () => {
    expect(getUserFriendlyErrorMessage("SOME_PRIVATE_DATABASE_DETAIL")).toBe(genericUserErrorMessage);
    expect(getUserFriendlyErrorMessage(new Error("MongoServerError: connection refused"))).toBe(genericUserErrorMessage);
    expect(getUserFriendlyErrorMessage(new TypeError("Failed to fetch"))).toContain("ارتباط با سرور");
  });

  it("keeps safe Persian validation messages", () => {
    expect(getUserFriendlyErrorMessage("لطفاً شماره تلفن را بررسی کنید.")).toBe("لطفاً شماره تلفن را بررسی کنید.");
  });
});
