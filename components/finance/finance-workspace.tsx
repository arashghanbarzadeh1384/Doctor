"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { formatCurrency, formatJalaliDate, formatNumber } from "@/lib/format";
import { useTenant } from "@/lib/tenant-context";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, PermissionDenied } from "@/components/ui/states";
import { RevenueTrendChart, type RevenuePoint } from "@/components/dashboard/revenue-trend-chart";

type PatientSummary = { firstName: string; lastName: string; nationalId: string };
type Invoice = {
  _id: string;
  patientId?: string;
  patient?: PatientSummary | null;
  amount: number;
  paidAmount: number;
  discountAmount: number;
  currency: string;
  status: string;
  issuedAt: string;
  items?: Array<{ name: string; price: number }>;
};
type Payment = { _id: string; invoiceId: string; amount: number; method: "CASH" | "CARD" | "TRANSFER" | "ONLINE"; status: string; createdAt: string; confirmedAt?: string };

const statusLabels: Record<string, string> = {
  UNPAID: "پرداخت‌نشده",
  PARTIAL: "پرداخت ناقص",
  PAID: "پرداخت‌شده",
  CANCELLED: "لغوشده",
  REFUNDED: "بازگشت‌خورده",
  PENDING: "در انتظار تأیید",
  CONFIRMED: "تأییدشده",
  FAILED: "ناموفق"
};

function statusLabel(status: string) {
  return statusLabels[status] || "وضعیت نامشخص";
}

function patientLabel(invoice: Invoice) {
  return invoice.patient
    ? `${invoice.patient.firstName} ${invoice.patient.lastName} · ${invoice.patient.nationalId}`
    : "بدون بیمار مرتبط";
}

function csrf(): Record<string, string> {
  const token = document.cookie.split("; ").find((item) => item.startsWith("csrf_token="))?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

async function json(response: Response) {
  const result: unknown = await response.json();
  if (!response.ok) {
    if (typeof result === "object" && result && "error" in result && result.error === "PAYMENT_EXCEEDS_OUTSTANDING") {
      throw new Error("مبلغ پرداختی بیشتر از ماندهٔ فاکتور است. فاکتور را دوباره انتخاب کنید تا مبلغ به‌روز شود.");
    }
    throw new Error(typeof result === "object" && result && "error" in result ? String(result.error) : "عملیات ناموفق بود.");
  }
  return result;
}

export function FinanceWorkspace() {
  const { userRole, isLoading: sessionLoading } = useTenant();
  const permitted = ["CLINIC_OWNER", "RECEPTIONIST"].includes(userRole || "");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [revenueTrend, setRevenueTrend] = useState<RevenuePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useSafeErrorState();
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [patientSearch, setPatientSearch] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Payment["method"]>("CASH");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!permitted) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [invoiceData, paymentData, metricsData] = await Promise.all([
        fetch("/api/v1/finance/invoices", { cache: "no-store" }).then(json),
        fetch("/api/v1/finance/payments", { cache: "no-store" }).then(json),
        fetch("/api/v1/dashboard/metrics", { cache: "no-store" }).then(json).catch(() => null)
      ]);
      setInvoices((invoiceData as { invoices: Invoice[] }).invoices);
      setPayments((paymentData as { payments: Payment[] }).payments);
      const finance = (metricsData as { finance?: { revenueTrend?: RevenuePoint[] } | null } | null)?.finance;
      setRevenueTrend(finance?.revenueTrend || []);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "دریافت دادهٔ مالی ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [permitted]);

  useEffect(() => {
    if (!sessionLoading) void load();
  }, [sessionLoading, load]);

  const visible = useMemo(() => {
    const search = patientSearch.trim().toLocaleLowerCase("fa-IR");
    return invoices.filter((invoice) => {
      const statusMatches = filter === "ALL" || invoice.status === filter;
      const patientMatches = !search || patientLabel(invoice).toLocaleLowerCase("fa-IR").includes(search);
      return statusMatches && patientMatches;
    });
  }, [filter, invoices, patientSearch]);
  const invoiceById = useMemo(() => new Map(invoices.map((invoice) => [invoice._id, invoice])), [invoices]);
  const outstanding = useMemo(() => invoices.reduce((total, invoice) => total + Math.max(0, invoice.amount - invoice.paidAmount - invoice.discountAmount), 0), [invoices]);

  useEffect(() => {
    const selectedInvoice = invoices.find((invoice) => invoice._id === invoiceId);
    if (selectedInvoice) {
      setAmount(String(Math.max(0, selectedInvoice.amount - selectedInvoice.paidAmount - selectedInvoice.discountAmount)));
    }
  }, [invoiceId, invoices]);

  async function createPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const selectedInvoice = invoices.find((invoice) => invoice._id === invoiceId);
    const selectedOutstanding = selectedInvoice
      ? Math.max(0, selectedInvoice.amount - selectedInvoice.paidAmount - selectedInvoice.discountAmount)
      : 0;
    if (!selectedInvoice || Number(amount) > selectedOutstanding) {
      setError("مبلغ پرداختی از ماندهٔ فاکتور بیشتر است. فاکتور را دوباره انتخاب کنید.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    let createdPayment: Payment | undefined;
    try {
      const result = await fetch("/api/v1/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrf() },
        body: JSON.stringify({ invoiceId, amount: Number(amount), method })
      }).then(json) as { payment: Payment };
      createdPayment = result.payment;
      if (method === "CASH") {
        try {
          await fetch("/api/v1/finance/payments/" + result.payment._id, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...csrf() },
            body: JSON.stringify({ action: "confirm" })
          }).then(json);
        } catch {
          setNotice(`پرداخت ثبت شد، اما تأیید آن کامل نشد. پیش از ثبت دوباره، تاریخچهٔ پرداخت‌ها را بررسی کنید. شناسهٔ پیگیری: ${result.payment._id}`);
          setInvoiceId("");
          setAmount("");
          await load();
          return;
        }
      }
      setNotice(method === "CASH" ? "پرداخت نقدی ثبت و تأیید شد." : "پرداخت ثبت شد و در انتظار تأیید است.");
      setInvoiceId("");
      setAmount("");
      await load();
    } catch (requestError) {
      if (createdPayment) {
        setNotice(`پرداخت ایجاد شد، اما پاسخ مرحلهٔ بعد دریافت نشد. برای جلوگیری از ثبت تکراری، ابتدا تاریخچه را بررسی کنید. شناسهٔ پیگیری: ${createdPayment._id}`);
        await load();
      } else {
        setError(requestError instanceof Error ? requestError.message : "ثبت پرداخت ناموفق بود.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (sessionLoading || loading) return <LoadingState label="در حال دریافت اطلاعات مالی…" />;
  if (!permitted) return <PermissionDenied />;
  if (error && invoices.length === 0) return <ErrorState message={error} retry={() => void load()} />;

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm text-app-muted">فاکتورها و پرداخت‌های مطب فعال</p>
        <h1 className="mt-1 text-2xl font-bold">مالی</h1>
      </header>
      {notice ? <p role="status" className="rounded-app border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p> : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="تعداد فاکتورها" value={formatNumber(invoices.length)} />
        <Metric label="ماندهٔ قابل دریافت" value={formatCurrency(outstanding)} />
        <Metric label="پرداخت‌های ثبت‌شده" value={formatNumber(payments.length)} />
      </div>
      <section className="rounded-app border border-app-border bg-white p-5 shadow-app sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-bold">نمودار درآمد روزانه</h2><p className="mt-1 text-xs text-app-muted">پرداخت‌های تأییدشده در ۳۰ روز گذشته، بر اساس روز</p></div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">۳۰ روز اخیر</span>
        </div>
        {revenueTrend.length ? <div className="mt-4"><RevenueTrendChart points={revenueTrend} /></div> : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">دادهٔ نمودار درآمد در دسترس نیست.</p>}
      </section>
      <section className="rounded-app border border-app-border bg-white p-5 shadow-app">
        <h2 className="font-bold">ثبت پرداخت</h2>
        <form onSubmit={(event) => void createPayment(event)} className="mt-4 grid gap-3 md:grid-cols-4">
          <label className="text-sm">فاکتور
            <select required value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)} className="mt-1 min-h-11 w-full rounded-app border px-3">
              <option value="">انتخاب فاکتور</option>
              {invoices.filter((invoice) => ["UNPAID", "PARTIAL"].includes(invoice.status)).map((invoice) => <option key={invoice._id} value={invoice._id}>{patientLabel(invoice)} · {formatJalaliDate(invoice.issuedAt)} · {formatCurrency(Math.max(0, invoice.amount - invoice.paidAmount - invoice.discountAmount))}</option>)}
            </select>
          </label>
          <label className="text-sm">مبلغ<input required min="1" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 min-h-11 w-full rounded-app border px-3" /></label>
          <label className="text-sm">روش
            <select value={method} onChange={(event) => setMethod(event.target.value as Payment["method"])} className="mt-1 min-h-11 w-full rounded-app border px-3">
              <option value="CASH">نقدی</option><option value="CARD">کارت</option><option value="TRANSFER">انتقال</option><option value="ONLINE">آنلاین</option>
            </select>
          </label>
          <div className="flex items-end"><Button type="submit" disabled={saving}>{saving ? "در حال ثبت…" : "ثبت پرداخت"}</Button></div>
        </form>
      </section>
      <section className="rounded-app border border-app-border bg-white shadow-app">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <h2 className="font-bold">فاکتورها</h2>
          <div className="flex flex-wrap gap-2">
            <input aria-label="جست‌وجوی فاکتور بر اساس بیمار" placeholder="نام یا کد ملی بیمار" value={patientSearch} onChange={(event) => setPatientSearch(event.target.value)} className="min-h-10 rounded-app border px-3 text-sm" />
            <select aria-label="فیلتر وضعیت فاکتور" value={filter} onChange={(event) => setFilter(event.target.value)} className="min-h-10 rounded-app border px-3 text-sm">
              <option value="ALL">همهٔ وضعیت‌ها</option><option value="UNPAID">پرداخت‌نشده</option><option value="PARTIAL">ناقص</option><option value="PAID">پرداخت‌شده</option><option value="CANCELLED">لغوشده</option><option value="REFUNDED">بازگشت‌خورده</option>
            </select>
          </div>
        </div>
        {visible.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[58rem] text-right text-sm">
              <thead className="border-y bg-slate-50 text-app-muted"><tr><th className="px-4 py-3">تاریخ</th><th className="px-4 py-3">بیمار</th><th className="px-4 py-3">شرح</th><th className="px-4 py-3">مبلغ</th><th className="px-4 py-3">پرداخت‌شده</th><th className="px-4 py-3">مانده</th><th className="px-4 py-3">وضعیت</th></tr></thead>
              <tbody className="divide-y">{visible.map((invoice) => <tr key={invoice._id}>
                <td className="px-4 py-3">{formatJalaliDate(invoice.issuedAt)}</td>
                <td className="px-4 py-3">{patientLabel(invoice)}</td>
                <td className="px-4 py-3">{invoice.items?.map((item) => item.name).filter(Boolean).join("، ") || "—"}</td>
                <td className="px-4 py-3">{formatCurrency(invoice.amount)}</td>
                <td className="px-4 py-3">{formatCurrency(invoice.paidAmount)}</td>
                <td className="px-4 py-3">{formatCurrency(Math.max(0, invoice.amount - invoice.paidAmount - invoice.discountAmount))}</td>
                <td className="px-4 py-3">{statusLabel(invoice.status)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        ) : <EmptyState title={patientSearch || filter !== "ALL" ? "فاکتوری با این فیلتر پیدا نشد" : "فاکتوری وجود ندارد"} description="فاکتورهای واقعی بیماران اینجا نمایش داده می‌شوند." />}
      </section>
      <section className="rounded-app border border-app-border bg-white p-5 shadow-app">
        <h2 className="font-bold">تاریخچهٔ پرداخت‌ها</h2>
        {payments.length ? <ul className="mt-3 divide-y">{payments.map((payment) => {
          const invoice = invoiceById.get(payment.invoiceId);
          return <li key={payment._id} className="flex justify-between gap-3 py-3 text-sm"><span>{invoice ? patientLabel(invoice) + " · " : ""}{formatJalaliDate(payment.confirmedAt || payment.createdAt)} · {payment.method} · {statusLabel(payment.status)}</span><span>{formatCurrency(payment.amount)}</span></li>;
        })}</ul> : <EmptyState title="پرداختی ثبت نشده است" description="پس از ثبت پرداخت، جزئیات واقعی آن در این بخش نمایش داده می‌شود." />}
      </section>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <article className="rounded-app border border-app-border bg-white p-5 shadow-app"><p className="text-sm text-app-muted">{label}</p><p className="mt-2 text-xl font-bold">{value}</p></article>;
}
