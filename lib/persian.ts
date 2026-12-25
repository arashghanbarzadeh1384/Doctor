import jMoment from "moment-jalaali";

export function toShamsi(date: Date | string | number): string {
  return jMoment(date).format("jYYYY/jMM/jDD");
}

export function toShortTime(date: Date | string | number): string {
  return new Date(date).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

export function toRial(amount: number) {
  return new Intl.NumberFormat("fa-IR", {
    style: "currency",
    currency: "IRR",
    maximumFractionDigits: 0
  }).format(amount);
}
