export function formatJalaliDate(value: string | Date, options: Intl.DateTimeFormatOptions = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...options
  }).format(date);
}

export function formatCurrency(value: number, currency?: string) {
  void currency;
  return formatNumber(value);
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}
