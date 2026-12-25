"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import type { Route } from "next";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { useTenant } from "@/lib/tenant-context";
import { formatJalaliDate, formatNumber } from "@/lib/format";
import { JalaliDateInput } from "@/components/ui/jalali-date-input";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDenied,
} from "@/components/ui/states";

type Gender = "MALE" | "FEMALE" | "OTHER";
type Patient = {
  _id: string;
  nationalId: string;
  firstName: string;
  lastName: string;
  phone: string;
  gender?: Gender;
  birthDate?: string;
  createdAt?: string;
};
type FormDataState = {
  nationalId: string;
  firstName: string;
  lastName: string;
  phone: string;
  gender: "" | Gender;
  birthDate: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelationship: string;
};
const initialForm = (): FormDataState => ({
  nationalId: "",
  firstName: "",
  lastName: "",
  phone: "",
  gender: "",
  birthDate: "",
  emergencyName: "",
  emergencyPhone: "",
  emergencyRelationship: "",
});

function csrfHeaders(): Record<string, string> {
  const token = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrf_token="))
    ?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

function errorText(payload: unknown) {
  return typeof payload === "object" && payload !== null && "error" in payload
    ? String(payload.error)
    : "عملیات ناموفق بود.";
}

export function PatientManagement() {
  const { userRole, isLoading: sessionLoading } = useTenant();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useSafeErrorState();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [notice, setNotice] = useState<string | null>(null);
  const canRead = [
    "CLINIC_OWNER",
    "DOCTOR",
    "RECEPTIONIST",
    "ACCOUNTANT",
    "PATIENT",
  ].includes(userRole || "");
  const canWrite = ["CLINIC_OWNER", "RECEPTIONIST"].includes(userRole || "");
  const limit = 20;

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (submittedQuery.trim()) params.set("q", submittedQuery.trim());
      const response = await fetch("/api/v1/patients?" + params.toString(), {
        cache: "no-store",
      });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(payload));
      const data = payload as { patients: Patient[]; total: number };
      setPatients(data.patients);
      setTotal(data.total);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "دریافت بیماران ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }, [canRead, page, submittedQuery]);

  useEffect(() => {
    if (!sessionLoading) void load();
  }, [sessionLoading, load]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSubmittedQuery(query);
  }

  function updateForm(key: keyof FormDataState, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function createPatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const payload = {
      nationalId: form.nationalId,
      firstName: form.firstName,
      lastName: form.lastName,
      phone: form.phone,
      ...(form.gender ? { gender: form.gender } : {}),
      ...(form.birthDate
        ? {
            birthDate: new Date(
              form.birthDate + "T00:00:00.000Z",
            ).toISOString(),
          }
        : {}),
      ...(form.emergencyName ||
      form.emergencyPhone ||
      form.emergencyRelationship
        ? {
            emergencyContact: {
              name: form.emergencyName,
              phone: form.emergencyPhone,
              relationship: form.emergencyRelationship,
            },
          }
        : {}),
    };
    try {
      const response = await fetch("/api/v1/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(result));
      setDialogOpen(false);
      setForm(initialForm());
      setNotice("پروندهٔ بیمار با موفقیت ثبت شد.");
      setPage(1);
      setSubmittedQuery("");
      setQuery("");
      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ثبت پرونده ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (sessionLoading || loading)
    return <LoadingState label="در حال دریافت پرونده‌های بیمار…" />;
  if (!canRead) return <PermissionDenied />;
  if (error && patients.length === 0)
    return <ErrorState message={error} retry={() => void load()} />;
  const pageCount = Math.max(1, Math.ceil(total / limit));

  return (
    <section className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-app-muted">
            پرونده‌های قابل‌مشاهده در tenant فعال
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            مدیریت بیماران
          </h1>
        </div>
        {canWrite ? (
          <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
            <Dialog.Trigger asChild>
              <Button>
                <Plus className="size-4" />
                ثبت بیمار جدید
              </Button>
            </Dialog.Trigger>
            <PatientDialog
              form={form}
              updateForm={updateForm}
              saving={saving}
              submit={createPatient}
            />
          </Dialog.Root>
        ) : null}
      </header>
      {notice ? (
        <p
          role="status"
          className="rounded-app border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
        >
          {notice}
        </p>
      ) : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      <div className="rounded-app border border-app-border bg-white p-4 shadow-app">
        <form
          onSubmit={submitSearch}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <label className="sr-only" htmlFor="patient-search">
            جست‌وجوی بیمار
          </label>
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute inset-y-0 right-3 my-auto size-5 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="patient-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="نام، نام خانوادگی یا کد ملی"
              className="min-h-11 w-full rounded-app border border-slate-300 bg-white py-2 pr-10 pl-3 text-sm"
            />
          </div>
          <Button type="submit" variant="secondary">
            جست‌وجو
          </Button>
        </form>
      </div>
      {patients.length === 0 ? (
        <EmptyState
          title="بیماری پیدا نشد"
          description={
            submittedQuery
              ? "نتیجه‌ای برای عبارت جست‌وجوشده وجود ندارد."
              : "هنوز پرونده‌ای ثبت نشده است."
          }
          action={
            canWrite
              ? { label: "ثبت اولین بیمار", onClick: () => setDialogOpen(true) }
              : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-app border border-app-border bg-white shadow-app">
          <ul className="space-y-3 p-3 sm:hidden" aria-label="فهرست بیماران">
            {patients.map((patient) => (
              <li key={patient._id}>
                <article className="rounded-app border border-app-border p-4">
                  <h2 className="font-semibold text-slate-950">
                    <Link className="hover:text-app-primary hover:underline" href={("/dashboard/patients/" + patient._id) as Route}>
                      {patient.firstName} {patient.lastName}
                    </Link>
                  </h2>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                    <div><dt className="text-xs text-app-muted">کد ملی</dt><dd className="mt-0.5">{patient.nationalId}</dd></div>
                    <div><dt className="text-xs text-app-muted">شماره تماس</dt><dd className="mt-0.5" dir="ltr">{patient.phone}</dd></div>
                    <div><dt className="text-xs text-app-muted">جنسیت</dt><dd className="mt-0.5">{patient.gender === "MALE" ? "مرد" : patient.gender === "FEMALE" ? "زن" : patient.gender === "OTHER" ? "سایر" : "—"}</dd></div>
                    <div><dt className="text-xs text-app-muted">تاریخ ثبت</dt><dd className="mt-0.5">{patient.createdAt ? formatJalaliDate(patient.createdAt) : "—"}</dd></div>
                  </dl>
                </article>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[42rem] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-app-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">بیمار</th>
                  <th className="px-4 py-3 font-medium">کد ملی</th>
                  <th className="px-4 py-3 font-medium">تماس</th>
                  <th className="px-4 py-3 font-medium">جنسیت</th>
                  <th className="px-4 py-3 font-medium">تاریخ ثبت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((patient) => (
                  <tr key={patient._id} className="hover:bg-slate-50">
                    <td className="px-4 py-4 font-medium text-slate-900">
                      <Link className="hover:text-app-primary hover:underline" href={("/dashboard/patients/" + patient._id) as Route}>
                        {patient.firstName} {patient.lastName}
                      </Link>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {patient.nationalId}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {patient.phone}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {patient.gender === "MALE"
                        ? "مرد"
                        : patient.gender === "FEMALE"
                          ? "زن"
                          : patient.gender === "OTHER"
                            ? "سایر"
                            : "—"}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {patient.createdAt
                        ? formatJalaliDate(patient.createdAt)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-app-border px-4 py-3 text-sm text-app-muted">
            <span>{formatNumber(total)} پرونده</span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                صفحه قبل
              </Button>
              <span>
                صفحه {formatNumber(page)} از {formatNumber(pageCount)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pageCount}
                onClick={() => setPage((value) => value + 1)}
              >
                صفحه بعد
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function PatientDialog({
  form,
  updateForm,
  saving,
  submit,
}: {
  form: FormDataState;
  updateForm: (key: keyof FormDataState, value: string) => void;
  saving: boolean;
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/35" />
      <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[90vh] w-auto max-w-2xl -translate-y-1/2 overflow-y-auto rounded-lg bg-white p-5 shadow-app-md sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Dialog.Title className="text-lg font-bold">
              ثبت پروندهٔ بیمار
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-app-muted">
              فیلدهای ضروری را تکمیل کنید. اعتبارسنجی نهایی در سرور انجام
              می‌شود.
            </Dialog.Description>
          </div>
          <Dialog.Close asChild>
            <button
              type="button"
              aria-label="بستن فرم"
              className="rounded-app p-2 text-slate-500 hover:bg-slate-100"
            >
              <X className="size-5" />
            </button>
          </Dialog.Close>
        </div>
        <form
          className="mt-6 grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => void submit(event)}
        >
          <Field
            label="نام"
            value={form.firstName}
            onChange={(value) => updateForm("firstName", value)}
          />
          <Field
            label="نام خانوادگی"
            value={form.lastName}
            onChange={(value) => updateForm("lastName", value)}
          />
          <Field
            label="کد ملی"
            value={form.nationalId}
            onChange={(value) => updateForm("nationalId", value)}
          />
          <Field
            label="شماره تماس"
            type="tel"
            value={form.phone}
            onChange={(value) => updateForm("phone", value)}
          />
          <label className="block text-sm font-medium text-slate-700">
            جنسیت
            <select
              value={form.gender}
              onChange={(event) => updateForm("gender", event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
            >
              <option value="">انتخاب نشده</option>
              <option value="MALE">مرد</option>
              <option value="FEMALE">زن</option>
              <option value="OTHER">سایر</option>
            </select>
          </label>
          <div className="block text-sm font-medium text-slate-700">
            <label htmlFor="patient-birth-date">تاریخ تولد <span className="font-normal text-app-muted">(اختیاری)</span></label>
            <JalaliDateInput
              id="patient-birth-date"
              name="birthDate"
              value={form.birthDate}
              onChange={(value) => updateForm("birthDate", value)}
              className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3 text-slate-950 focus:border-app-primary"
            />
          </div>
          <div className="sm:col-span-2 border-t border-app-border pt-4">
            <p className="text-sm font-bold">تماس اضطراری (اختیاری)</p>
          </div>
          <Field
            label="نام تماس اضطراری"
            required={false}
            value={form.emergencyName}
            onChange={(value) => updateForm("emergencyName", value)}
          />
          <Field
            label="شماره تماس اضطراری"
            type="tel"
            required={false}
            value={form.emergencyPhone}
            onChange={(value) => updateForm("emergencyPhone", value)}
          />
          <Field
            label="نسبت"
            required={false}
            value={form.emergencyRelationship}
            onChange={(value) => updateForm("emergencyRelationship", value)}
          />
          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <Dialog.Close asChild>
              <Button variant="secondary">انصراف</Button>
            </Dialog.Close>
            <Button type="submit" disabled={saving}>
              {saving ? "در حال ثبت…" : "ثبت پرونده"}
            </Button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        type={type}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
      />
    </label>
  );
}
