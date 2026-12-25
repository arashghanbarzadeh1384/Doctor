"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, FileText, ReceiptText, Stethoscope, UserRound } from "lucide-react";
import { formatCurrency, formatJalaliDate, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";

type Patient = { _id: string; nationalId: string; firstName: string; lastName: string; phone: string; gender?: "MALE" | "FEMALE" | "OTHER"; birthDate?: string; createdAt: string; emergencyContact?: { name?: string; phone?: string; relationship?: string }; medicalHistory?: { allergies?: string[]; chronicDiseases?: string[]; surgeries?: string[]; medications?: string[]; familyHistory?: string[]; notes?: string } };
type Appointment = { _id: string; date: string; startTime: string; endTime: string; type: string; status: string; notes?: string };
type Record = { _id: string; chiefComplaint: string; createdAt: string; diagnosis?: { icd10?: string; description?: string }; vitals?: { bp?: string; hr?: number; temp?: number; weight?: number }; prescriptions?: Array<{ medication?: string; dosage?: string; frequency?: string }> };
type FileItem = { _id: string; originalName: string; mimeType: string; size: number; createdAt: string };
type Invoice = { _id: string; amount: number; paidAmount?: number; discountAmount?: number; status: string; issuedAt: string; items?: Array<{ name: string; price: number }> };
type Payment = { _id: string; invoiceId: string; amount: number; method: string; status: string; confirmedAt?: string; createdAt: string };
type TimelineEvent = { id: string; type: string; at: string; title: string; detail?: string };
type ProfileData = { patient: Patient; appointments: Appointment[] | null; records: Record[] | null; files: FileItem[] | null; invoices: Invoice[] | null; payments: Payment[] | null; latestVitals: Record["vitals"] | null; timeline: TimelineEvent[] };

async function readJson(response: Response) {
  const body: unknown = await response.json();
  if (!response.ok) throw new Error(typeof body === "object" && body !== null && "error" in body ? String(body.error) : "دریافت پرونده ناموفق بود.");
  return body as ProfileData;
}

const genderLabel = (value?: Patient["gender"]) => value === "MALE" ? "مرد" : value === "FEMALE" ? "زن" : value === "OTHER" ? "سایر" : "ثبت نشده";
const fileSize = (value: number) => value < 1024 * 1024 ? formatNumber(Math.max(1, Math.round(value / 1024))) + " کیلوبایت" : formatNumber(Math.round(value / (1024 * 1024) * 10) / 10) + " مگابایت";
function csrfHeaders(): { [key: string]: string } { const token = document.cookie.split("; ").find((item) => item.startsWith("csrf_token="))?.split("=")[1]; return token ? { "x-csrf-token": decodeURIComponent(token) } : {}; }

export function PatientProfile() {
  const params = useParams<{ id: string }>();
  const patientId = Array.isArray(params.id) ? params.id[0] : params.id;
  const [data, setData] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useSafeErrorState();
  const load = useCallback(async () => {
    if (!patientId) return;
    setLoading(true); setError(null);
    try { setData(await fetch("/api/v1/patients/" + patientId + "/timeline", { cache: "no-store" }).then(readJson)); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "دریافت پرونده ناموفق بود."); }
    finally { setLoading(false); }
  }, [patientId]);
  useEffect(() => { void load(); }, [load]);
  const prescriptions = useMemo(() => data?.records?.flatMap((record) => (record.prescriptions || []).map((item) => ({ ...item, recordId: record._id, createdAt: record.createdAt }))) || [], [data]);
  if (loading) return <LoadingState label="در حال دریافت پروندهٔ بیمار…" />;
  if (error || !data) return <ErrorState message={error || "دریافت پرونده ناموفق بود."} retry={() => void load()} />;
  const patient = data.patient;
  return <section className="space-y-6">
    <header className="flex flex-col justify-between gap-4 border-b border-app-border pb-5 sm:flex-row sm:items-start"><div className="flex items-start gap-4"><span className="rounded-app bg-teal-50 p-3 text-app-primary"><UserRound className="size-7" aria-hidden="true" /></span><div><p className="text-sm text-app-muted">پروندهٔ بیمار</p><h1 className="mt-1 text-2xl font-bold tracking-tight">{patient.firstName} {patient.lastName}</h1><p className="mt-2 text-sm text-app-muted">کد ملی: {patient.nationalId} · ثبت در {formatJalaliDate(patient.createdAt)}</p></div></div><Link href="/dashboard/patients"><Button variant="secondary">بازگشت به بیماران</Button></Link></header>
    <div className="grid gap-5 xl:grid-cols-3"><Card title="اطلاعات پایه" icon={UserRound}><Definition label="نام و نام خانوادگی" value={patient.firstName + " " + patient.lastName} /><Definition label="کد ملی" value={patient.nationalId} /><Definition label="جنسیت" value={genderLabel(patient.gender)} /><Definition label="تاریخ تولد" value={patient.birthDate ? formatJalaliDate(patient.birthDate) : "ثبت نشده"} /></Card><Card title="تماس" icon={UserRound}><Definition label="شماره تماس" value={patient.phone} /><Definition label="تاریخ ثبت" value={formatJalaliDate(patient.createdAt)} /></Card><Card title="تماس اضطراری" icon={UserRound}><Definition label="نام" value={patient.emergencyContact?.name || "ثبت نشده"} /><Definition label="شماره تماس" value={patient.emergencyContact?.phone || "ثبت نشده"} /><Definition label="نسبت" value={patient.emergencyContact?.relationship || "ثبت نشده"} /></Card></div>
    <Card title="سابقهٔ پزشکی"><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"><History title="حساسیت‌ها" values={patient.medicalHistory?.allergies} /><History title="داروها" values={patient.medicalHistory?.medications} /><History title="بیماری‌های مزمن" values={patient.medicalHistory?.chronicDiseases} /><History title="سوابق جراحی" values={patient.medicalHistory?.surgeries} /><History title="سابقهٔ خانوادگی" values={patient.medicalHistory?.familyHistory} /><History title="یادداشت‌ها" values={patient.medicalHistory?.notes ? [patient.medicalHistory.notes] : []} /></div></Card>
    <Card title="علائم حیاتی اخیر"><Vitals value={data.latestVitals} /></Card>
    <div className="grid gap-6 xl:grid-cols-2"><Card title="نوبت‌ها" icon={CalendarDays}><Appointments items={data.appointments} /></Card><Card title="پروندهٔ الکترونیکی" icon={Stethoscope}><Records items={data.records} /></Card></div>
    <Card title="نسخه‌ها" icon={FileText}>{data.records === null ? <Restricted /> : prescriptions.length === 0 ? <EmptyState title="نسخه‌ای ثبت نشده است" description="نسخه‌های ذخیره‌شده در پروندهٔ الکترونیکی اینجا نمایش داده می‌شوند." /> : <div className="overflow-x-auto"><table className="w-full min-w-[38rem] text-right text-sm"><thead className="border-b border-app-border text-app-muted"><tr><th className="px-3 py-3 font-medium">دارو</th><th className="px-3 py-3 font-medium">دوز</th><th className="px-3 py-3 font-medium">دفعات مصرف</th><th className="px-3 py-3 font-medium">تاریخ ثبت</th></tr></thead><tbody className="divide-y divide-slate-100">{prescriptions.map((item, index) => <tr key={item.recordId + "-" + index}><td className="px-3 py-3 font-medium">{item.medication || "ثبت نشده"}</td><td className="px-3 py-3">{item.dosage || "ثبت نشده"}</td><td className="px-3 py-3">{item.frequency || "ثبت نشده"}</td><td className="px-3 py-3">{formatJalaliDate(item.createdAt)}</td></tr>)}</tbody></table></div>}</Card>
    <div className="grid gap-6 xl:grid-cols-2"><Card title="امور مالی" icon={ReceiptText}><Finance patientId={patient._id} patientName={patient.firstName + " " + patient.lastName} invoices={data.invoices} payments={data.payments} onInvoiceCreated={() => load()} /></Card><Card title="فایل‌های پزشکی" icon={FileText}><Files files={data.files} /></Card></div>
    <Card title="خط زمانی پرونده">{data.timeline.length === 0 ? <EmptyState title="رخدادی ثبت نشده است" description="با ثبت فعالیت‌های واقعی پرونده، رخدادها به‌ترتیب زمان نمایش داده می‌شوند." /> : <ol className="relative space-y-4 border-r border-slate-200 pr-6">{data.timeline.map((event) => <li key={event.id} className="relative"><span className="absolute -right-[1.78rem] top-1.5 size-3 rounded-full bg-app-primary ring-4 ring-white" aria-hidden="true" /><p className="font-medium text-slate-900">{event.title}</p>{event.detail ? <p className="mt-1 text-sm text-app-muted">{event.detail}</p> : null}<time className="mt-1 block text-xs text-app-muted">{formatJalaliDate(event.at, { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}</time></li>)}</ol>}</Card>
  </section>;
}

function Card({ title, icon: Icon, children }: { title: string; icon?: typeof UserRound; children: React.ReactNode }) { return <section className="rounded-app border border-app-border bg-white p-5 shadow-app"><div className="mb-5 flex items-center gap-2">{Icon ? <Icon className="size-5 text-app-primary" aria-hidden="true" /> : null}<h2 className="font-bold text-app-foreground">{title}</h2></div>{children}</section>; }
function Definition({ label, value }: { label: string; value: string }) { return <dl className="flex items-start justify-between gap-4 border-b border-slate-100 py-2 last:border-0"><dt className="text-sm text-app-muted">{label}</dt><dd className="text-left text-sm font-medium text-slate-900">{value}</dd></dl>; }
function History({ title, values }: { title: string; values?: string[] }) { return <div className="rounded-app bg-slate-50 p-4"><h3 className="text-sm font-bold text-slate-900">{title}</h3>{values?.length ? <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-700">{values.map((value, index) => <li key={index}>{value}</li>)}</ul> : <p className="mt-3 text-sm text-app-muted">ثبت نشده</p>}</div>; }
function Restricted() { return <p className="text-sm text-app-muted">دسترسی این بخش برای نقش فعلی شما مجاز نیست.</p>; }
function Vitals({ value }: { value: Record["vitals"] | null }) { if (!value) return <EmptyState title="علائم حیاتی ثبت نشده است" description="با ثبت نخستین پروندهٔ الکترونیکی، علائم حیاتی در این بخش دیده می‌شود." />; return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Vital label="فشار خون" value={value.bp} /><Vital label="ضربان قلب" value={value.hr ? formatNumber(value.hr) + " bpm" : undefined} /><Vital label="دما" value={value.temp ? formatNumber(value.temp) + " °C" : undefined} /><Vital label="وزن" value={value.weight ? formatNumber(value.weight) + " kg" : undefined} /></div>; }
function Vital({ label, value }: { label: string; value?: string }) { return <div className="rounded-app bg-slate-50 p-4"><p className="text-xs text-app-muted">{label}</p><p className="mt-2 font-bold text-slate-900">{value || "ثبت نشده"}</p></div>; }
function Appointments({ items }: { items: Appointment[] | null }) { if (items === null) return <Restricted />; if (!items.length) return <EmptyState title="نوبتی ثبت نشده است" description="نوبت‌های واقعی بیمار در این بخش نمایش داده می‌شوند." />; return <ul className="divide-y divide-slate-100">{items.slice(0, 10).map((item) => <li key={item._id} className="py-3"><div className="flex justify-between gap-4"><p className="font-medium">{item.type}</p><span className="text-xs text-app-muted">{item.status}</span></div><p className="mt-1 text-sm text-app-muted">{formatJalaliDate(item.date)} · {item.startTime} تا {item.endTime}</p>{item.notes ? <p className="mt-1 text-sm text-slate-700">{item.notes}</p> : null}</li>)}</ul>; }
function Records({ items }: { items: Record[] | null }) { if (items === null) return <Restricted />; if (!items.length) return <EmptyState title="پروندهٔ الکترونیکی ثبت نشده است" description="ویزیت‌های ثبت‌شدهٔ بیمار در این بخش نمایش داده می‌شوند." />; return <ul className="divide-y divide-slate-100">{items.slice(0, 10).map((record) => <li key={record._id} className="py-3"><p className="font-medium">{record.chiefComplaint}</p>{record.diagnosis?.description || record.diagnosis?.icd10 ? <p className="mt-1 text-sm text-slate-700">{[record.diagnosis.icd10, record.diagnosis.description].filter(Boolean).join(" · ")}</p> : null}<p className="mt-1 text-xs text-app-muted">{formatJalaliDate(record.createdAt)}</p></li>)}</ul>; }
function Finance({ patientId, patientName, invoices, payments, onInvoiceCreated }: { patientId: string; patientName: string; invoices: Invoice[] | null; payments: Payment[] | null; onInvoiceCreated: () => Promise<void> }) {
  const [creating, setCreating] = useState(false);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useSafeErrorState();
  const [notice, setNotice] = useState<string | null>(null);

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !invoices) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/finance/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          patientId,
          amount: Number(amount),
          items: [{ name: description.trim(), price: Number(amount) }]
        })
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(typeof result === "object" && result !== null && "error" in result ? String(result.error) : "ثبت فاکتور ناموفق بود.");
      }
      setDescription("");
      setAmount("");
      setNotice("فاکتور برای " + patientName + " ثبت شد.");
      await onInvoiceCreated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ثبت فاکتور ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  if (invoices === null || payments === null) return <Restricted />;
  return (
    <div className="space-y-5">
      {error ? <p role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p> : null}
      {notice ? <p role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p> : null}
      <form onSubmit={(event) => void createInvoice(event)} className="space-y-3 rounded-app bg-slate-50 p-4">
        <h3 className="text-sm font-bold">افزودن فاکتور برای {patientName}</h3>
        <label className="block text-sm">شرح خدمت
          <input required maxLength={120} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 min-h-10 w-full rounded-app border px-3" />
        </label>
        <label className="block text-sm">مبلغ
          <input required min="1" step="1" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 min-h-10 w-full rounded-app border px-3" />
        </label>
        <Button type="submit" disabled={saving}>{saving ? "در حال ثبت…" : "ثبت فاکتور"}</Button>
      </form>
      <PatientPaymentStatus invoices={invoices} payments={payments} onUpdated={onInvoiceCreated} />
      <div>
        <h3 className="text-sm font-bold">فاکتورها</h3>
        {invoices.length ? <ul className="mt-2 divide-y divide-slate-100">{invoices.map((invoice) => <li key={invoice._id} className="flex justify-between gap-3 py-2 text-sm"><span>{formatJalaliDate(invoice.issuedAt)} · {invoice.status}{invoice.items?.[0]?.name ? " · " + invoice.items[0].name : ""}</span><span>{formatCurrency(invoice.amount)}</span></li>)}</ul> : <p className="mt-2 text-sm text-app-muted">فاکتوری برای این بیمار ثبت نشده است.</p>}
      </div>
      <div>
        <h3 className="text-sm font-bold">پرداخت‌ها</h3>
        {payments.length ? <ul className="mt-2 divide-y divide-slate-100">{payments.slice(0, 6).map((payment) => <li key={payment._id} className="flex justify-between gap-3 py-2 text-sm"><span>{formatJalaliDate(payment.confirmedAt || payment.createdAt)} · {payment.method} · {payment.status}</span><span>{formatCurrency(payment.amount)}</span></li>)}</ul> : <p className="mt-2 text-sm text-app-muted">پرداختی ثبت نشده است.</p>}
      </div>
    </div>
  );
}
function PatientPaymentStatus({ invoices, payments, onUpdated }: { invoices: Invoice[]; payments: Payment[]; onUpdated: () => Promise<void> }) {
  const [savingInvoiceId, setSavingInvoiceId] = useState<string | null>(null);
  const [error, setError] = useSafeErrorState();
  const [notice, setNotice] = useState<string | null>(null);

  async function markPaid(invoice: Invoice) {
    const remaining = Math.max(0, invoice.amount - (invoice.paidAmount || 0) - (invoice.discountAmount || 0));
    if (savingInvoiceId || remaining === 0 || payments.some((payment) => payment.invoiceId === invoice._id && payment.status === "PENDING")) return;
    setSavingInvoiceId(invoice._id);
    setError(null);
    setNotice(null);
    let paymentCreated = false;
    try {
      const createdResponse = await fetch("/api/v1/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ invoiceId: invoice._id, amount: remaining, method: "CASH" })
      });
      const createdBody: unknown = await createdResponse.json();
      if (!createdResponse.ok || typeof createdBody !== "object" || !createdBody || !("payment" in createdBody)) {
        const code = typeof createdBody === "object" && createdBody && "error" in createdBody ? String(createdBody.error) : "PAYMENT_FAILED";
        throw new Error(code);
      }
      const payment = createdBody.payment as { _id: string };
      paymentCreated = true;
      const confirmationResponse = await fetch("/api/v1/finance/payments/" + payment._id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action: "confirm" })
      });
      const confirmationBody: unknown = await confirmationResponse.json();
      if (!confirmationResponse.ok) {
        const code = typeof confirmationBody === "object" && confirmationBody && "error" in confirmationBody ? String(confirmationBody.error) : "PAYMENT_CONFIRMATION_FAILED";
        throw new Error(code);
      }
      setNotice("پرداخت کامل ثبت و تأیید شد.");
      await onUpdated();
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : "PAYMENT_FAILED";
      setError(code === "PAYMENT_EXCEEDS_OUTSTANDING"
        ? "ماندهٔ فاکتور تغییر کرده است؛ صفحه را تازه‌سازی و دوباره بررسی کنید."
        : paymentCreated
          ? "پرداخت ایجاد شده اما تأیید نشد؛ وضعیت پرداخت را در بخش مالی بررسی کنید."
          : "ثبت پرداخت انجام نشد. دوباره تلاش کنید.");
      if (paymentCreated) await onUpdated();
    } finally {
      setSavingInvoiceId(null);
    }
  }

  return (
    <section className="space-y-3 rounded-app border border-app-border p-4">
      <h3 className="font-bold">وضعیت پرداخت بیمار</h3>
      {error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-emerald-800">{notice}</p> : null}
      {invoices.length ? <ul className="divide-y divide-slate-100">{invoices.map((invoice) => {
        const remaining = Math.max(0, invoice.amount - (invoice.paidAmount || 0) - (invoice.discountAmount || 0));
        const pending = payments.some((payment) => payment.invoiceId === invoice._id && payment.status === "PENDING");
        const paid = invoice.status === "PAID" || remaining === 0;
        const canPay = !paid && !pending && ["UNPAID", "PARTIAL"].includes(invoice.status);
        const label = paid ? "پرداخت‌شده" : invoice.status === "CANCELLED" ? "لغوشده" : invoice.status === "REFUNDED" ? "بازپرداخت‌شده" : pending ? "پرداخت در انتظار تأیید" : remaining < invoice.amount ? "پرداخت ناقص" : "پرداخت‌نشده";
        return <li key={invoice._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <span>{invoice.items?.[0]?.name || "فاکتور"} · {label} · مانده: {formatCurrency(remaining)}</span>
          {canPay && <Button type="button" size="sm" disabled={savingInvoiceId !== null} onClick={() => void markPaid(invoice)}>{savingInvoiceId === invoice._id ? "در حال ثبت…" : "ثبت پرداخت کامل نقدی"}</Button>}
        </li>;
      })}</ul> : <p className="text-sm text-app-muted">برای بیمار فاکتوری ثبت نشده است.</p>}
    </section>
  );
}

function Files({ files }: { files: FileItem[] | null }) { if (files === null) return <Restricted />; if (!files.length) return <EmptyState title="فایلی ثبت نشده است" description="فایل‌های پزشکیِ فعال بیمار در این بخش نمایش داده می‌شوند." />; return <ul className="divide-y divide-slate-100">{files.slice(0, 10).map((file) => <li key={file._id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium text-slate-900">{file.originalName}</p><p className="mt-1 text-xs text-app-muted">{file.mimeType} · {fileSize(file.size)} · {formatJalaliDate(file.createdAt)}</p></div><a href={"/api/v1/files/" + file._id}><Button variant="secondary" size="sm">دریافت امن</Button></a></li>)}</ul>; }
