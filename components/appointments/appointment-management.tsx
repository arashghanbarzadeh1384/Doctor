"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";

import * as Dialog from "@radix-ui/react-dialog";
import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useState } from "react";
import { CalendarPlus, Search, X } from "lucide-react";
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

type Appointment = {
  _id: string;
  patientId: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string;
  status: "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  notes?: string;
  patient?: { firstName: string; lastName: string; nationalId: string } | null;
};
type PatientOption = {
  _id: string;
  firstName: string;
  lastName: string;
  nationalId: string;
};
type DoctorOption = { _id: string; name: string };
type FormState = {
  patientId: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string;
  notes: string;
};
const initialForm = (): FormState => ({
  patientId: "",
  date: new Date().toISOString().slice(0, 10),
  startTime: "09:00",
  endTime: "09:30",
  type: "ویزیت",
  notes: "",
});

function availableDefaultTime(dateKey: string, appointments: Appointment[]) {
  const minutes = (time: string) => {
    const [hours, value] = time.split(":").map(Number);
    return hours * 60 + value;
  };
  const formatTime = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  const dayAppointments = appointments
    .filter((appointment) => appointment.status !== "CANCELLED" && new Date(appointment.date).toISOString().slice(0, 10) === dateKey)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
  let start = 9 * 60;
  while (start + 30 < 24 * 60) {
    const conflict = dayAppointments.find((appointment) => minutes(appointment.startTime) < start + 30 && minutes(appointment.endTime) > start);
    if (!conflict) break;
    start = Math.max(start + 1, minutes(conflict.endTime));
  }
  if (start + 30 >= 24 * 60) start = 9 * 60;
  return { startTime: formatTime(start), endTime: formatTime(start + 30) };
}

function csrfHeaders(): Record<string, string> {
  const token = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrf_token="))
    ?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

function errorText(payload: unknown) {
  if (typeof payload === "object" && payload !== null && "error" in payload) {
    const code = String(payload.error);
    if (code === "APPOINTMENT_CONFLICT")
      return "این ساعت با نوبت دیگری هم‌زمان است. لطفاً ساعت دیگری انتخاب کنید.";
    if (code === "WORKSPACE_DOCTOR_NOT_CONFIGURED") return "پزشک اصلی این مطب تنظیم نشده است؛ با پشتیبانی تماس بگیرید.";
    if (code === "PATIENT_NOT_FOUND") return "بیمار انتخاب‌شده پیدا نشد.";
    return code;
  }
  return "عملیات ناموفق بود.";
}

async function json(response: Response) {
  const payload: unknown = await response.json();
  if (!response.ok) throw new Error(errorText(payload));
  return payload;
}

const statusLabel: Record<Appointment["status"], string> = {
  SCHEDULED: "برنامه‌ریزی‌شده",
  COMPLETED: "تکمیل‌شده",
  CANCELLED: "لغوشده",
  NO_SHOW: "عدم مراجعه",
};

export function AppointmentManagement() {
  const { userRole, isLoading: sessionLoading } = useTenant();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientPage, setPatientPage] = useState(1);
  const [patientTotal, setPatientTotal] = useState(0);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useSafeErrorState();
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [appointmentSearch, setAppointmentSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState<"CURRENT" | "ALL" | Appointment["status"]>("CURRENT");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(initialForm);
  const canManage = ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"].includes(
    userRole || "",
  );

  const load = useCallback(async () => {
    if (!canManage) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [appointmentData, optionsData] = await Promise.all([
        fetch("/api/v1/appointments", { cache: "no-store" }).then(json),
        fetch("/api/v1/appointments/options", { cache: "no-store" }).then(json),
      ]);
      setAppointments((appointmentData as { items: Appointment[] }).items);
      setPatients((optionsData as { patients: { items: PatientOption[] } }).patients.items);
      setDoctors((optionsData as { doctors: DoctorOption[] }).doctors);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "دریافت نوبت‌ها ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    if (!sessionLoading) void load();
  }, [sessionLoading, load]);

  useEffect(() => {
    if (!open || !canManage || patientSearch.trim().length < 2) {
      setPatients([]);
      setPatientTotal(0);
      setSearchingPatients(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingPatients(true);
      try {
        const params = new URLSearchParams({ q: patientSearch.trim(), page: String(patientPage), limit: "20" });
        const payload = await fetch("/api/v1/appointments/options?" + params.toString(), { cache: "no-store", signal: controller.signal }).then(json) as {
          patients: { items: PatientOption[]; total: number };
        };
        setPatients(payload.patients.items);
        setPatientTotal(payload.patients.total);
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "جست‌وجوی بیمار ناموفق بود.");
      } finally {
        if (!controller.signal.aborted) setSearchingPatients(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [canManage, open, patientPage, patientSearch]);
  const visibleAppointments = useMemo(() => {
    const query = appointmentSearch.trim().toLocaleLowerCase();
    return appointments.filter((appointment) => {
      const date = new Date(appointment.date).toISOString().slice(0, 10);
      const name = `${appointment.patient?.firstName ?? ""} ${appointment.patient?.lastName ?? ""}`.trim().toLocaleLowerCase();
      const nationalId = appointment.patient?.nationalId ?? "";
      const statusMatches = statusFilter === "ALL" || (statusFilter === "CURRENT" ? appointment.status !== "CANCELLED" : appointment.status === statusFilter);
      return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo) &&
        statusMatches && (!query || name.includes(query) || nationalId.includes(query));
    });
  }, [appointments, appointmentSearch, dateFrom, dateTo, statusFilter]);
  const doctorNames = useMemo(
    () => new Map(doctors.map((doctor) => [doctor._id, doctor.name])),
    [doctors],
  );

  function set(key: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function prepareNewAppointment() {
    const draft = initialForm();
    Object.assign(draft, availableDefaultTime(draft.date, appointments));
    setEditing(null);
    setPatientSearch("");
    setForm(draft);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || form.startTime >= form.endTime) {
      if (form.startTime >= form.endTime)
        setError("زمان پایان باید بعد از زمان شروع باشد.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        ...form,
        date: new Date(form.date + "T00:00:00.000Z").toISOString(),
        ...(!editing && !form.notes ? { notes: undefined } : {}),
      };
      const response = await fetch(editing ? "/api/v1/appointments/" + editing._id : "/api/v1/appointments", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(payload),
      });
      await json(response);
      setOpen(false);
      setEditing(null);
      setForm(initialForm());
      setPatientSearch("");
      setNotice(editing ? "تغییرات نوبت ذخیره شد." : "نوبت با موفقیت ثبت شد.");
      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ثبت نوبت ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  }

  function edit(appointment: Appointment) {
    setEditing(appointment);
    setForm({
      patientId: appointment.patientId,
      date: new Date(appointment.date).toISOString().slice(0, 10),
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      type: appointment.type,
      notes: appointment.notes || "",
    });
    setPatientSearch(appointment.patient ? `${appointment.patient.firstName} ${appointment.patient.lastName}` : "");
    setOpen(true);
  }

  async function changeStatus(appointment: Appointment, status: Appointment["status"]) {
    if (saving || appointment.status === status) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/appointments/" + appointment._id, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ status }),
      });
      await json(response);
      setNotice(status === "CANCELLED" ? "نوبت لغو شد و از فهرست نوبت‌های جاری برداشته شد." : status === "COMPLETED" ? "وضعیت نوبت به انجام‌شده تغییر کرد." : "وضعیت نوبت به‌روزرسانی شد.");
      await load();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "تغییر وضعیت نوبت ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (sessionLoading || loading)
    return <LoadingState label="در حال دریافت نوبت‌ها…" />;
  if (!canManage) return <PermissionDenied />;
  if (error && appointments.length === 0)
    return <ErrorState message={error} retry={() => void load()} />;
  return (
    <section className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-app-muted">
            نوبت‌های ثبت‌شده در کلینیک فعال
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            مدیریت نوبت‌ها
          </h1>
        </div>
        <Dialog.Root open={open} onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            setEditing(null);
            setPatientSearch("");
            setForm(initialForm());
          }
        }}>
          <Dialog.Trigger asChild>
            <Button onClick={prepareNewAppointment}>
              <CalendarPlus className="size-4" />
              ثبت نوبت جدید
            </Button>
          </Dialog.Trigger>
          <AppointmentDialog
            editing={Boolean(editing)}
            form={form}
            set={set}
            onDateChange={(date) => {
              if (!editing && date) {
                setForm((current) => ({ ...current, date, ...availableDefaultTime(date, appointments) }));
              } else {
                set("date", date);
              }
            }}
            patients={patients}
            patientSearch={patientSearch}
            patientPage={patientPage}
            patientTotal={patientTotal}
            searchingPatients={searchingPatients}
            onPatientSearch={(value) => {
              setPatientSearch(value);
              setPatientPage(1);
              set("patientId", "");
            }}
            onPatientSelect={(patient) => {
              set("patientId", patient._id);
              setPatientSearch(patient.firstName + " " + patient.lastName);
            }}
            onPatientPageChange={setPatientPage}
            saving={saving}
            submit={submit}
          />
        </Dialog.Root>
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
      {appointments.length > 0 ? (
        <div className="rounded-app border border-app-border bg-white p-4 shadow-app sm:p-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(15rem,1fr)_repeat(3,minmax(11rem,.55fr))]">
            <label className="block text-sm font-medium text-slate-700">
              جست‌وجوی بیمار
              <span className="relative mt-1.5 block">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input value={appointmentSearch} onChange={(event) => setAppointmentSearch(event.target.value)} placeholder="نام یا کد ملی بیمار" className="min-h-11 w-full rounded-app border border-slate-300 pr-9 pl-3" />
              </span>
            </label>
            <div className="block text-sm font-medium text-slate-700">
              <label htmlFor="appointment-from">از تاریخ</label>
              <JalaliDateInput id="appointment-from" value={dateFrom} onChange={setDateFrom} className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3 text-slate-950" />
            </div>
            <div className="block text-sm font-medium text-slate-700">
              <label htmlFor="appointment-to">تا تاریخ</label>
              <JalaliDateInput id="appointment-to" value={dateTo} onChange={setDateTo} className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3 text-slate-950" />
            </div>
            <label htmlFor="appointment-status-filter" className="block text-sm font-medium text-slate-700">
              وضعیت نوبت
              <select id="appointment-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3">
                <option value="CURRENT">نوبت‌های جاری (بدون لغوشده‌ها)</option>
                <option value="ALL">همهٔ نوبت‌ها</option>
                <option value="SCHEDULED">برنامه‌ریزی‌شده</option>
                <option value="COMPLETED">انجام‌شده</option>
                <option value="CANCELLED">لغوشده</option>
                <option value="NO_SHOW">عدم مراجعه</option>
              </select>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-app-muted">
            <span>{formatNumber(visibleAppointments.length)} نوبت</span>
            {appointmentSearch || dateFrom || dateTo || statusFilter !== "CURRENT" ? <button type="button" className="font-semibold text-app-primary hover:underline" onClick={() => { setAppointmentSearch(""); setDateFrom(""); setDateTo(""); setStatusFilter("CURRENT"); }}>پاک کردن فیلترها</button> : null}
          </div>
        </div>
      ) : null}
      {appointments.length === 0 ? (
        <EmptyState
          title="نوبتی ثبت نشده است"
          description="برای شروع، نخستین نوبت این کلینیک را ثبت کنید."
          action={{ label: "ثبت نوبت", onClick: () => setOpen(true) }}
        />
      ) : visibleAppointments.length === 0 ? (
        <EmptyState title="نوبتی با این مشخصات پیدا نشد" description="نام بیمار یا بازهٔ تاریخ را تغییر دهید." />
      ) : (
        <div className="overflow-hidden rounded-app border border-app-border bg-white shadow-app">
          <ul className="space-y-3 p-3 sm:hidden" aria-label="فهرست نوبت‌ها">
            {visibleAppointments.map((appointment) => (
              <li key={appointment._id}>
                <article className="rounded-app border border-app-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-slate-950">{appointment.type}</h2>
                      <p className="mt-1 text-sm text-app-muted">{formatJalaliDate(appointment.date)} · {appointment.startTime} تا {appointment.endTime}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{statusLabel[appointment.status]}</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="text-xs text-app-muted">بیمار</dt><dd className="mt-0.5">{appointment.patient ? `${appointment.patient.firstName} ${appointment.patient.lastName}` : "بیمار مشخص نشده"}<span className="mt-1 block break-all text-xs text-app-muted">شناسهٔ بیمار: {appointment.patientId}</span><span className="mt-0.5 block text-xs text-app-muted">کد ملی: {appointment.patient?.nationalId || "—"}</span></dd></div>
                    <div><dt className="text-xs text-app-muted">پزشک</dt><dd className="mt-0.5">{doctorNames.get(appointment.doctorId) || "پزشک مشخص نشده"}</dd></div>
                  </dl>
                  {appointment.status !== "COMPLETED" ? <div className="mt-3 flex flex-wrap gap-2"><Button variant="secondary" size="sm" disabled={saving} onClick={() => edit(appointment)}>ویرایش</Button>{appointment.status !== "CANCELLED" ? <Button variant="secondary" size="sm" disabled={saving} onClick={() => void changeStatus(appointment, "COMPLETED")}>انجام شد</Button> : null}{appointment.status !== "CANCELLED" ? <Button variant="ghost" size="sm" disabled={saving} onClick={() => void changeStatus(appointment, "CANCELLED")}>لغو نوبت</Button> : null}</div> : null}
                </article>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[46rem] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-app-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">زمان</th>
                  <th className="px-4 py-3 font-medium">بیمار</th>
                  <th className="px-4 py-3 font-medium">پزشک</th>
                  <th className="px-4 py-3 font-medium">نوع</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleAppointments.map((appointment) => (
                  <tr key={appointment._id}>
                    <td className="px-4 py-4 text-slate-600">
                      <p>{formatJalaliDate(appointment.date)}</p>
                      <p className="mt-1 text-xs">
                        {appointment.startTime} تا {appointment.endTime}
                      </p>
                    </td>
                    <td className="px-4 py-4 font-medium text-slate-900">
                      <><span className="block">{appointment.patient ? `${appointment.patient.firstName} ${appointment.patient.lastName}` : "بیمار مشخص نشده"}</span><span className="mt-1 block break-all text-xs font-normal text-app-muted">شناسهٔ بیمار: {appointment.patientId}</span><span className="mt-0.5 block text-xs font-normal text-app-muted">کد ملی: {appointment.patient?.nationalId || "—"}</span></>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {doctorNames.get(appointment.doctorId) || "شناسهٔ پزشک"}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {appointment.type}
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                        {statusLabel[appointment.status]}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {appointment.status !== "COMPLETED" ? <div className="flex gap-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={saving}
                          onClick={() => edit(appointment)}
                        >
                          ویرایش
                        </Button>
                        {appointment.status !== "CANCELLED" ? <Button
                          variant="secondary"
                          size="sm"
                          disabled={saving}
                          onClick={() => void changeStatus(appointment, "COMPLETED")}
                        >
                          انجام شد
                        </Button> : null}
                        {appointment.status !== "CANCELLED" ? <Button
                          variant="ghost"
                          size="sm"
                          disabled={saving}
                          onClick={() => void changeStatus(appointment, "CANCELLED")}
                        >
                          لغو
                        </Button> : null}
                      </div> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function AppointmentDialog({
  editing,
  form,
  set,
  onDateChange,
  patients,
  patientSearch,
  patientPage,
  patientTotal,
  searchingPatients,
  onPatientSearch,
  onPatientSelect,
  onPatientPageChange,
  saving,
  submit,
}: {
  editing: boolean;
  form: FormState;
  set: (key: keyof FormState, value: string) => void;
  onDateChange: (date: string) => void;
  patients: PatientOption[];
  patientSearch: string;
  patientPage: number;
  patientTotal: number;
  searchingPatients: boolean;
  onPatientSearch: (value: string) => void;
  onPatientSelect: (patient: PatientOption) => void;
  onPatientPageChange: (page: number) => void;
  saving: boolean;
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/35" />
      <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[90vh] w-auto max-w-xl -translate-y-1/2 overflow-y-auto rounded-lg bg-white p-5 shadow-app-md sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Dialog.Title className="text-lg font-bold">
              {editing ? "ویرایش نوبت" : "ثبت نوبت جدید"}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-app-muted">
              بیمار، تاریخ و ساعت را وارد کنید. برای چند نوبت در یک روز، ساعت‌ها نباید با هم تداخل داشته باشند.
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
          <PatientSearchField
            label="بیمار"
            query={patientSearch}
            options={patients}
            selectedId={form.patientId}
            page={patientPage}
            total={patientTotal}
            loading={searchingPatients}
            onQueryChange={onPatientSearch}
            onSelect={onPatientSelect}
            onPageChange={onPatientPageChange}
          />
          <div className="block text-sm font-medium text-slate-700">
            <label htmlFor="appointment-date">تاریخ نوبت</label>
            <JalaliDateInput
              id="appointment-date"
              name="date"
              value={form.date}
              required
              onChange={onDateChange}
              className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3 text-slate-950 focus:border-app-primary"
            />
          </div>
          <InputField
            label="نوع نوبت"
            value={form.type}
            onChange={(value) => set("type", value)}
          />
          <InputField
            label="زمان شروع"
            type="time"
            value={form.startTime}
            onChange={(value) => set("startTime", value)}
          />
          <InputField
            label="زمان پایان"
            type="time"
            value={form.endTime}
            onChange={(value) => set("endTime", value)}
          />
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            یادداشت
            <textarea
              value={form.notes}
              onChange={(event) => set("notes", event.target.value)}
              className="mt-1.5 min-h-24 w-full rounded-app border border-slate-300 p-3"
            />
          </label>
          <div className="sm:col-span-2 flex justify-end gap-3">
            <Dialog.Close asChild>
              <Button variant="secondary">انصراف</Button>
            </Dialog.Close>
            <Button
              type="submit"
              disabled={saving || !form.patientId}
            >
              {saving ? (editing ? "در حال ذخیره…" : "در حال ثبت…") : (editing ? "ذخیرهٔ تغییرات" : "ثبت نوبت")}
            </Button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  );
}

function InputField({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        required
        type={type}
        lang={type === "time" ? "fa-IR" : undefined}
        dir={type === "time" ? "ltr" : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
      />
    </label>
  );
}

function PatientSearchField({
  label,
  query,
  options,
  selectedId,
  page,
  total,
  loading,
  onQueryChange,
  onSelect,
  onPageChange,
}: {
  label: string;
  query: string;
  options: PatientOption[];
  selectedId: string;
  page: number;
  total: number;
  loading: boolean;
  onQueryChange: (value: string) => void;
  onSelect: (patient: PatientOption) => void;
  onPageChange: (page: number) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(-1);
  const pageCount = Math.max(1, Math.ceil(total / 20));

  useEffect(() => {
    setActiveIndex(-1);
  }, [options, query]);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && options.length) {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, options.length - 1));
    }
    if (event.key === "ArrowUp" && options.length) {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
    }
    if (event.key === "Enter" && activeIndex >= 0 && options[activeIndex]) {
      event.preventDefault();
      onSelect(options[activeIndex]);
    }
    if (event.key === "Escape") setActiveIndex(-1);
  }

  return (
    <div className="relative text-sm font-medium text-slate-700">
      <label htmlFor="appointment-patient-search">{label}</label>
      <input
        id="appointment-patient-search"
        required={!selectedId}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="نام یا کد ملی بیمار را جست‌وجو کنید"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={query.trim().length >= 2}
        aria-controls="appointment-patient-results"
        aria-activedescendant={activeIndex >= 0 ? "appointment-patient-option-" + activeIndex : undefined}
        className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
      />
      <input type="hidden" name="patientId" value={selectedId} />
      <div className="mt-2 min-h-5 text-xs font-normal text-app-muted" aria-live="polite">
        {query.trim().length < 2 ? "حداقل دو نویسه برای جست‌وجو وارد کنید." : loading ? "در حال جست‌وجو…" : selectedId ? "بیمار انتخاب شده است." : total === 0 ? "بیماری پیدا نشد." : formatNumber(total) + " نتیجه پیدا شد."}
      </div>
      {query.trim().length >= 2 && options.length ? (
        <div className="mt-2 overflow-hidden rounded-app border border-slate-200 bg-white shadow-app" id="appointment-patient-results" role="listbox" aria-label="نتایج جست‌وجوی بیمار">
          <ul className="max-h-48 overflow-y-auto divide-y divide-slate-100">
            {options.map((patient, index) => (
              <li key={patient._id}>
                <button
                  id={"appointment-patient-option-" + index}
                  type="button"
                  role="option"
                  aria-selected={patient._id === selectedId}
                  className={"w-full px-3 py-2 text-right text-sm hover:bg-teal-50 focus:bg-teal-50 focus:outline-none " + (index === activeIndex ? "bg-teal-50" : "")}
                  onClick={() => onSelect(patient)}
                >
                  <span className="font-medium text-slate-900">{patient.firstName} {patient.lastName}</span>
                  <span className="mr-2 text-xs text-app-muted">{patient.nationalId}</span>
                </button>
              </li>
            ))}
          </ul>
          {pageCount > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2 text-xs">
              <button type="button" className="rounded px-2 py-1 disabled:opacity-40" disabled={page === 1 || loading} onClick={() => onPageChange(page - 1)}>قبلی</button>
              <span>{formatNumber(page)} از {formatNumber(pageCount)}</span>
              <button type="button" className="rounded px-2 py-1 disabled:opacity-40" disabled={page === pageCount || loading} onClick={() => onPageChange(page + 1)}>بعدی</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
