import { describe, expect, it } from "vitest";
import { formatJalaliInputDate, jalaliDaysInMonth, parseJalaliInputDate } from "@/lib/jalali-date-input";

describe("Jalali form date conversion", () => {
  it("parses Persian digits into the API's Gregorian date format", () => {
    expect(parseJalaliInputDate("۱۴۰۵/۰۷/۰۶")).toBe("2026-09-28");
  });

  it("accepts unpadded month and day values", () => {
    expect(parseJalaliInputDate("1405/7/6")).toBe("2026-09-28");
  });

  it("formats stored Gregorian dates with Persian digits", () => {
    expect(formatJalaliInputDate("2026-09-28")).toBe("۱۴۰۵/۰۷/۰۶");
  });

  it("rejects impossible Jalali dates instead of silently rolling them over", () => {
    expect(parseJalaliInputDate("۱۴۰۴/۱۲/۳۰")).toBeNull();
  });

  it("returns the correct length for Jalali months including leap Esfand", () => {
    expect(jalaliDaysInMonth(1405, 0)).toBe(31);
    expect(jalaliDaysInMonth(1405, 6)).toBe(30);
    expect(jalaliDaysInMonth(1403, 11)).toBe(30);
    expect(jalaliDaysInMonth(1404, 11)).toBe(29);
  });
});
