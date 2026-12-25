"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";
import { FormEvent, useEffect, useState } from "react";
import { formatJalaliDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDenied,
} from "@/components/ui/states";
import { useTenant } from "@/lib/tenant-context";
import { MedicationAutocomplete } from "@/components/emr/medication-autocomplete";

type Patient = {
  _id: string;
  firstName: string;
  lastName: string;
  nationalId: string;
  phone: string;
  gender?: string;
  birthDate?: string;
  medicalHistory?: {
    allergies?: string[];
    chronicDiseases?: string[];
    surgeries?: string[];
  };
};
type Appointment = {
  _id: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string;
  status: string;
};
type Prescription = { medication: string; dosage: string; frequency: string };
type EmrRecord = {
  _id: string;
  chiefComplaint: string;
  diagnosis?: { icd10?: string; description?: string };
  vitals?: { bp?: string; hr?: number; temp?: number; weight?: number };
  prescriptions?: Prescription[];
  createdAt: string;
};
const blank = () => ({
  chiefComplaint: "",
  diagnosisIcd10: "",
  diagnosisDescription: "",
  bp: "",
  hr: "",
  temp: "",
  weight: "",
  prescriptions: [] as Prescription[],
});
function csrf(): Record<string, string> {
  const token = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrf_token="))
    ?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}
async function json(response: Response) {
  const data: unknown = await response.json();
  if (!response.ok)
    throw new Error(
      typeof data === "object" && data && "error" in data
        ? String(data.error)
        : "عملیات ناموفق بود.",
    );
  return data;
}

export function EmrWorkspace() {
  const { userRole, isLoading: sessionLoading } = useTenant();
  const permitted = ["CLINIC_OWNER", "DOCTOR"].includes(userRole || "");
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [records, setRecords] = useState<EmrRecord[]>([]);
  const [appointmentId, setAppointmentId] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(blank);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useSafeErrorState();
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!permitted || query.trim().length < 2) {
      setPatients([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void fetch(
        "/api/v1/patients?q=" + encodeURIComponent(query.trim()) + "&limit=20",
        { cache: "no-store" },
      )
        .then(json)
        .then((data) => setPatients((data as { patients: Patient[] }).patients))
        .catch((reason) =>
          setError(
            reason instanceof Error
              ? reason.message
              : "جست‌وجوی بیمار ناموفق بود.",
          ),
        );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [permitted, query]);
  async function selectPatient(next: Patient) {
    setPatient(next);
    setQuery(next.firstName + " " + next.lastName);
    setPatients([]);
    setLoading(true);
    setError(null);
    setEditing(null);
    setForm(blank());
    try {
      const [recordData, appointmentData] = await Promise.all([
        fetch("/api/v1/emr?patientId=" + next._id, { cache: "no-store" }).then(
          json,
        ),
        fetch("/api/v1/appointments?patientId=" + next._id, {
          cache: "no-store",
        }).then(json),
      ]);
      setRecords((recordData as { timeline: EmrRecord[] }).timeline);
      setAppointments(
        (appointmentData as { items: Appointment[] }).items.filter(
          (item) => item.status !== "CANCELLED",
        ),
      );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "دریافت پرونده ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }
  function edit(record: EmrRecord) {
    setEditing(record._id);
    setForm({
      chiefComplaint: record.chiefComplaint,
      diagnosisIcd10: record.diagnosis?.icd10 || "",
      diagnosisDescription: record.diagnosis?.description || "",
      bp: record.vitals?.bp || "",
      hr: record.vitals?.hr ? String(record.vitals.hr) : "",
      temp: record.vitals?.temp ? String(record.vitals.temp) : "",
      weight: record.vitals?.weight ? String(record.vitals.weight) : "",
      prescriptions: record.prescriptions || [],
    });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!patient || saving || (!editing && !appointmentId)) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const payload = {
      ...(editing
        ? {}
        : {
            patientId: patient._id,
            doctorId: appointments.find((item) => item._id === appointmentId)
              ?.doctorId,
            appointmentId,
          }),
      chiefComplaint: form.chiefComplaint,
      diagnosisIcd10: form.diagnosisIcd10 || undefined,
      diagnosisDescription: form.diagnosisDescription || undefined,
      vitals: {
        ...(form.bp ? { bp: form.bp } : {}),
        ...(form.hr ? { hr: Number(form.hr) } : {}),
        ...(form.temp ? { temp: Number(form.temp) } : {}),
        ...(form.weight ? { weight: Number(form.weight) } : {}),
      },
      prescriptions: form.prescriptions,
    };
    try {
      await fetch(editing ? "/api/v1/emr/" + editing : "/api/v1/emr", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...csrf() },
        body: JSON.stringify(payload),
      }).then(json);
      setNotice(
        editing ? "رکورد با موفقیت ویرایش شد." : "رکورد با موفقیت ثبت شد.",
      );
      await selectPatient(patient);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "ذخیرهٔ رکورد ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  }
  if (sessionLoading) return <LoadingState label="در حال بررسی دسترسی…" />;
  if (!permitted) return <PermissionDenied />;
  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm text-app-muted">
          ثبت و مرور امن پروندهٔ الکترونیکی
        </p>
        <h1 className="mt-1 text-2xl font-bold">پروندهٔ الکترونیکی</h1>
      </header>
      <section className="rounded-app border border-app-border bg-white p-5 shadow-app">
        <label className="block text-sm font-medium">
          جست‌وجوی بیمار
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="نام یا کد ملی بیمار"
            className="mt-2 min-h-11 w-full rounded-app border border-slate-300 px-3"
          />
        </label>
        {query.trim().length >= 2 && patients.length ? (
          <ul className="mt-3 divide-y rounded-app border">
            {patients.map((item) => (
              <li key={item._id}>
                <button
                  type="button"
                  className="w-full px-3 py-3 text-right hover:bg-teal-50"
                  onClick={() => void selectPatient(item)}
                >
                  {item.firstName} {item.lastName}{" "}
                  <span className="text-xs text-app-muted">
                    {item.nationalId}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      {loading ? <LoadingState label="در حال دریافت سوابق بیمار…" /> : null}
      {error ? (
        <ErrorState
          message={error}
          retry={() => patient && void selectPatient(patient)}
        />
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-app border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
        >
          {notice}
        </p>
      ) : null}
      {patient && !loading ? (
        <>
          <section className="rounded-app border border-app-border bg-white p-5 shadow-app">
            <h2 className="font-bold">
              {patient.firstName} {patient.lastName}
            </h2>
            <p className="mt-2 text-sm text-app-muted">
              کد ملی: {patient.nationalId} · {patient.phone} ·{" "}
              {patient.gender || "جنسیت ثبت نشده"}
            </p>
            {patient.medicalHistory ? (
              <p className="mt-3 text-sm text-app-muted">
                حساسیت‌ها:{" "}
                {patient.medicalHistory.allergies?.join("، ") || "ثبت نشده"} ·
                بیماری‌ها:{" "}
                {patient.medicalHistory.chronicDiseases?.join("، ") ||
                  "ثبت نشده"}
              </p>
            ) : null}
          </section>
          <form
            onSubmit={(event) => void save(event)}
            className="grid gap-5 lg:grid-cols-2"
          >
            <section className="space-y-4 rounded-app border border-app-border bg-white p-5 shadow-app">
              <h2 className="font-bold">
                {editing ? "ویرایش رکورد" : "ثبت رکورد جدید"}
              </h2>
              {!editing ? (
                <label className="block text-sm">
                  نوبت مرتبط
                  <select
                    required
                    value={appointmentId}
                    onChange={(event) => setAppointmentId(event.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-app border px-3"
                  >
                    <option value="">انتخاب نوبت</option>
                    {appointments.map((item) => (
                      <option key={item._id} value={item._id}>
                        {formatJalaliDate(item.date)} · {item.startTime} ·{" "}
                        {item.type}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <Field
                label="شکایت اصلی"
                value={form.chiefComplaint}
                set={(value) => setForm({ ...form, chiefComplaint: value })}
                required
              />
              <Field
                label="ICD-10"
                value={form.diagnosisIcd10}
                set={(value) => setForm({ ...form, diagnosisIcd10: value })}
              />
              <Field
                label="تشخیص"
                value={form.diagnosisDescription}
                set={(value) =>
                  setForm({ ...form, diagnosisDescription: value })
                }
              />
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="فشار خون"
                  value={form.bp}
                  set={(value) => setForm({ ...form, bp: value })}
                />
                <Field
                  label="ضربان (bpm)"
                  type="number"
                  value={form.hr}
                  set={(value) => setForm({ ...form, hr: value })}
                />
                <Field
                  label="دما (°C)"
                  type="number"
                  value={form.temp}
                  set={(value) => setForm({ ...form, temp: value })}
                />
                <Field
                  label="وزن (kg)"
                  type="number"
                  value={form.weight}
                  set={(value) => setForm({ ...form, weight: value })}
                />
              </div>
            </section>
            <section className="space-y-4 rounded-app border border-app-border bg-white p-5 shadow-app">
              <h2 className="font-bold">نسخه‌ها</h2>
              {form.prescriptions.map((item, index) => (
                <div
                  key={index}
                  className="grid gap-2 rounded-app bg-slate-50 p-3"
                >
                  <MedicationAutocomplete
                    value={item.medication}
                    onChange={(value) => {
                      const prescriptions = [...form.prescriptions];
                      prescriptions[index] = { ...item, medication: value };
                      setForm({ ...form, prescriptions });
                    }}
                    required
                  />
                  <Field
                    label="دوز"
                    value={item.dosage}
                    set={(value) => {
                      const prescriptions = [...form.prescriptions];
                      prescriptions[index] = { ...item, dosage: value };
                      setForm({ ...form, prescriptions });
                    }}
                    required
                  />
                  <Field
                    label="دفعات مصرف"
                    value={item.frequency}
                    set={(value) => {
                      const prescriptions = [...form.prescriptions];
                      prescriptions[index] = { ...item, frequency: value };
                      setForm({ ...form, prescriptions });
                    }}
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setForm({
                        ...form,
                        prescriptions: form.prescriptions.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      })
                    }
                  >
                    حذف دارو
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setForm({
                    ...form,
                    prescriptions: [
                      ...form.prescriptions,
                      { medication: "", dosage: "", frequency: "" },
                    ],
                  })
                }
              >
                افزودن دارو
              </Button>
              <div className="flex gap-3">
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "در حال ذخیره…"
                    : editing
                      ? "ذخیرهٔ تغییرات"
                      : "ثبت رکورد"}
                </Button>
                {editing ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setEditing(null);
                      setForm(blank());
                    }}
                  >
                    انصراف
                  </Button>
                ) : null}
              </div>
              <p className="text-xs text-app-muted">
                یادداشت بالینی، follow-up، مدت/دستور نسخه و اتصال attachment در
                مدل فعلی EMR پشتیبانی نمی‌شود؛ این UI آن‌ها را شبیه‌سازی
                نمی‌کند.
              </p>
            </section>
          </form>
          <section className="rounded-app border border-app-border bg-white p-5 shadow-app">
            <h2 className="font-bold">تاریخچهٔ رکوردها</h2>
            {records.length ? (
              <ul className="mt-3 divide-y">
                {records.map((record) => (
                  <li
                    key={record._id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-medium">{record.chiefComplaint}</p>
                      <p className="text-sm text-app-muted">
                        {record.diagnosis?.description ||
                          record.diagnosis?.icd10 ||
                          "تشخیص ثبت نشده"}{" "}
                        · {formatJalaliDate(record.createdAt)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() => edit(record)}
                    >
                      ویرایش
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="رکوردی ثبت نشده است"
                description="با ثبت نخستین ویزیت، تاریخچهٔ واقعی بیمار اینجا دیده می‌شود."
              />
            )}
          </section>
        </>
      ) : !loading && !error ? (
        <EmptyState
          title="یک بیمار انتخاب کنید"
          description="برای نمایش یا ثبت پرونده، نام یا کد ملی بیمار را جست‌وجو کنید."
        />
      ) : null}
    </section>
  );
}
function Field({
  label,
  value,
  set,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  set: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        required={required}
        type={type}
        value={value}
        onChange={(event) => set(event.target.value)}
        className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
      />
    </label>
  );
}
