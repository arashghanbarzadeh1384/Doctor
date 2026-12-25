import jMoment from "moment-jalaali";

const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
const arabicDigits = "٠١٢٣٤٥٦٧٨٩";

function normalizeDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String(persianDigits.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit)))
    .replace(/[.-]/g, "/");
}

export function formatJalaliInputDate(value: string) {
  if (!value) return "";
  const parsed = jMoment(value, "YYYY-MM-DD", true);
  if (!parsed.isValid()) return "";
  return parsed.format("jYYYY/jMM/jDD").replace(/[0-9]/g, (digit: string) => persianDigits[Number(digit)]);
}

export function parseJalaliInputDate(value: string) {
  const normalized = normalizeDigits(value.trim());
  if (!normalized) return null;
  const parts = normalized.split("/");
  const normalizedDate = parts.length === 3
    ? `${parts[0].padStart(4, "0")}/${parts[1].padStart(2, "0")}/${parts[2].padStart(2, "0")}`
    : normalized;
  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(normalizedDate)) return null;
  const parsed = jMoment(normalizedDate, "jYYYY/jMM/jDD", true);
  if (!parsed.isValid() || parsed.format("jYYYY/jMM/jDD") !== normalizedDate) return null;
  return parsed.format("YYYY-MM-DD");
}

export function jalaliDaysInMonth(year: number, monthIndex: number) {
  if (!Number.isInteger(year) || !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) return 0;
  if (monthIndex < 6) return 31;
  if (monthIndex < 11) return 30;
  return parseJalaliInputDate(`${year}/12/30`) ? 30 : 29;
}
