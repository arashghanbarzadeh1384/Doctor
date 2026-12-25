"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { formatJalaliDate, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";

type Tenant = {
  _id: string;
  name: string;
  slug: string;
  domain?: string;
  plan: "BASIC" | "PRO" | "PREMIUM" | "CLINIC";
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  deletedAt?: string | null;
};
type TenantStatusFilter = "ALL" | "ACTIVE" | "SUSPENDED" | "DELETED";
type FormValues = {
  name: string;
  slug: string;
  domain: string;
  plan: Tenant["plan"];
};

const planLabels: Record<Tenant["plan"], string> = {
  BASIC: "پایه",
  PRO: "حرفه‌ای",
  PREMIUM: "پریمیوم",
  CLINIC: "کلینیک",
};
const emptyForm = (): FormValues => ({
  name: "",
  slug: "",
  domain: "",
  plan: "BASIC",
});
const errorLabels: Record<string, string> = {
  TENANT_EXISTS: "این شناسهٔ پنل قبلاً استفاده شده است.",
  TENANT_NOT_FOUND: "پنل موردنظر پیدا نشد.",
  TENANT_ALREADY_DELETED: "این پنل قبلاً حذف شده است.",
  TENANT_NOT_DELETED: "این پنل در وضعیت حذف‌شده نیست.",
  CONFIRMATION_MISMATCH: "شناسهٔ پنل با مقدار تأییدشده مطابقت ندارد.",
  INVALID_PAYLOAD: "اطلاعات واردشده معتبر نیست.",
  INTERNAL_ERROR: "عملیات انجام نشد؛ دوباره تلاش کنید.",
};

function csrf(): Record<string, string> {
  const token = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrf_token="))
    ?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

async function json(response: Response) {
  const payload: unknown = await response.json();
  if (!response.ok) {
    const code =
      typeof payload === "object" && payload && "error" in payload
        ? String(payload.error)
        : "INTERNAL_ERROR";
    throw new Error(errorLabels[code] || "درخواست ناموفق بود.");
  }
  return payload;
}

export function AdminTenantManagement() {
  const [items, setItems] = useState<Tenant[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<TenantStatusFilter>("ALL");
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null);
  const [confirmationSlug, setConfirmationSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const limit = 20;
  const pageCount = Math.max(1, Math.ceil(total / limit));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status !== "ALL") params.set("status", status);
      const result = (await fetch(`/api/admin/tenants?${params}`, {
        cache: "no-store",
      }).then(json)) as { tenants: Tenant[]; total: number };
      setItems(result.tenants);
      setTotal(result.total);
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "دریافت پنل‌ها ناموفق بود.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await fetch("/api/admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrf() },
        body: JSON.stringify({ ...form, domain: form.domain || undefined }),
      }).then(json);
      setForm(emptyForm());
      setShowForm(false);
      toast.success("پنل با موفقیت ایجاد شد.");
      if (page !== 1) setPage(1);
      else await load();
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : "ایجاد پنل ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function update(
    tenant: Tenant,
    changes: Partial<Pick<Tenant, "status" | "plan">>,
  ) {
    if (savingId) return;
    if (
      changes.status === "SUSPENDED" &&
      !window.confirm(
        "با تعلیق پنل، ورود و نشست‌های فعال همهٔ کاربران آن قطع می‌شود. ادامه می‌دهید؟",
      )
    ) {
      return;
    }

    setSavingId(tenant._id);
    try {
      await fetch("/api/admin/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...csrf() },
        body: JSON.stringify({ id: tenant._id, ...changes }),
      }).then(json);
      toast.success(
        changes.status === "SUSPENDED"
          ? "پنل پزشک تعلیق شد."
          : changes.status === "ACTIVE"
            ? "پنل دوباره فعال شد؛ کاربران باید دوباره وارد شوند."
            : "تغییرات پنل ذخیره شد.",
      );
      await load();
    } catch (reason) {
      toast.error(
        reason instanceof Error
          ? reason.message
          : "به‌روزرسانی پنل ناموفق بود.",
      );
    } finally {
      setSavingId(null);
    }
  }

  function remove(tenant: Tenant) {
    if (savingId) return;
    setConfirmationSlug("");
    setDeleteTarget(tenant);
  }

  async function confirmDelete() {
    const tenant = deleteTarget;
    if (!tenant || savingId) return;
    if (confirmationSlug.trim().toLowerCase() !== tenant.slug.toLowerCase()) {
      toast.error("شناسهٔ واردشده با شناسهٔ پنل مطابقت ندارد.");
      return;
    }

    setSavingId(tenant._id);
    try {
      await fetch("/api/admin/tenants", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...csrf() },
        body: JSON.stringify({ id: tenant._id, confirmationSlug }),
      }).then(json);
      toast.success("پنل حذف نرم شد؛ اطلاعات حفظ شده و پنل قابل بازیابی است.");
      setDeleteTarget(null);
      setConfirmationSlug("");
      setItems((current) => current.filter((item) => item._id !== tenant._id));
      setTotal((current) => Math.max(0, current - 1));
      setStatus("ALL");
      setPage(1);
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : "حذف پنل ناموفق بود.",
      );
    } finally {
      setSavingId(null);
    }
  }

  async function restore(tenant: Tenant) {
    if (savingId) return;
    if (!window.confirm(`پنل «${tenant.name}» دوباره فعال شود؟`)) return;
    setSavingId(tenant._id);
    try {
      await fetch("/api/admin/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...csrf() },
        body: JSON.stringify({ id: tenant._id, action: "restore" }),
      }).then(json);
      toast.success("پنل بازیابی شد؛ کاربران باید دوباره وارد شوند.");
      await load();
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : "بازیابی پنل ناموفق بود.",
      );
    } finally {
      setSavingId(null);
    }
  }

  function changeFilter(value: TenantStatusFilter) {
    setStatus(value);
    setPage(1);
  }

  return (
    <>
      <section className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-app-muted">مدیریت پنل‌های سامانه</p>
            <h1 className="mt-1 text-2xl font-bold">کلینیک‌ها و پنل پزشکان</h1>
          </div>
          <Button onClick={() => setShowForm((value) => !value)}>
            {showForm ? "بستن فرم" : "ایجاد پنل"}
          </Button>
        </header>

        {showForm ? (
          <form
            onSubmit={(event) => void create(event)}
            className="grid gap-4 rounded-app border border-app-border bg-white p-5 shadow-app md:grid-cols-2"
          >
            <h2 className="font-bold md:col-span-2">پنل جدید</h2>
            <Field
              label="نام کلینیک"
              value={form.name}
              onChange={(name) => setForm({ ...form, name })}
              required
            />
            <Field
              label="شناسهٔ آدرس پنل (slug)"
              value={form.slug}
              onChange={(slug) =>
                setForm({
                  ...form,
                  slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                })
              }
              required
            />
            <Field
              label="دامنه (اختیاری)"
              value={form.domain}
              onChange={(domain) => setForm({ ...form, domain })}
            />
            <label className="block text-sm font-medium">
              طرح
              <select
                value={form.plan}
                onChange={(event) =>
                  setForm({
                    ...form,
                    plan: event.target.value as Tenant["plan"],
                  })
                }
                className="mt-1.5 min-h-11 w-full rounded-app border px-3"
              >
                <PlanOptions />
              </select>
            </label>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? "در حال ایجاد…" : "ثبت پنل"}
              </Button>
            </div>
          </form>
        ) : null}

        <section className="overflow-hidden rounded-app border border-app-border bg-white shadow-app">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <h2 className="font-bold">
              فهرست پنل‌ها{" "}
              <span className="mr-1 text-sm font-normal text-app-muted">
                ({formatNumber(total)})
              </span>
            </h2>
            <label className="text-sm">
              وضعیت
              <select
                value={status}
                onChange={(event) =>
                  changeFilter(event.target.value as TenantStatusFilter)
                }
                className="mr-2 min-h-10 rounded-app border px-3"
              >
                <option value="ALL">همهٔ پنل‌های فعال/معلق</option>
                <option value="ACTIVE">فعال</option>
                <option value="SUSPENDED">معلق</option>
                <option value="DELETED">حذف نرم‌شده</option>
              </select>
            </label>
          </div>

          {loading ? (
            <LoadingState label="در حال دریافت پنل‌ها…" />
          ) : error ? (
            <ErrorState message={error} retry={() => void load()} />
          ) : items.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[68rem] text-right text-sm">
                  <thead className="bg-slate-50 text-app-muted">
                    <tr>
                      <th className="px-4 py-3">کلینیک</th>
                      <th className="px-4 py-3">شناسه / دامنه</th>
                      <th className="px-4 py-3">طرح</th>
                      <th className="px-4 py-3">وضعیت</th>
                      <th className="px-4 py-3">تاریخ ایجاد</th>
                      <th className="px-4 py-3">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((tenant) => (
                      <TenantRow
                        key={tenant._id}
                        tenant={tenant}
                        saving={savingId === tenant._id}
                        onUpdate={(changes) => void update(tenant, changes)}
                        onDelete={() => void remove(tenant)}
                        onRestore={() => void restore(tenant)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="flex items-center justify-between border-t p-4 text-sm">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage(page - 1)}
                >
                  قبلی
                </Button>
                <span>
                  صفحهٔ {formatNumber(page)} از {formatNumber(pageCount)}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= pageCount || loading}
                  onClick={() => setPage(page + 1)}
                >
                  بعدی
                </Button>
              </footer>
            </>
          ) : (
            <EmptyState
              title="پنلی پیدا نشد"
              description="برای وضعیت انتخاب‌شده داده‌ای وجود ندارد."
            />
          )}
        </section>
      </section>
      <Dialog.Root
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !savingId) {
            setDeleteTarget(null);
            setConfirmationSlug("");
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-app border border-app-border bg-white p-6 shadow-app-md focus:outline-none">
            <div className="mb-5 flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-700">
              <AlertTriangle className="size-6" aria-hidden="true" />
            </div>
            <Dialog.Title className="text-xl font-bold">
              حذف پنل پزشک
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-7 text-app-muted">
              دسترسی پنل قطع می‌شود، اما اطلاعات و پرونده‌ها پاک نمی‌شوند و
              بعداً قابل بازیابی هستند. برای تأیید، شناسهٔ این پنل را وارد کنید.
            </Dialog.Description>
            {deleteTarget ? (
              <div className="mt-4 rounded-app bg-slate-50 p-3 text-sm">
                <span className="text-app-muted">پنل:</span> {deleteTarget.name}
                <span className="mx-2 text-app-muted">·</span>
                <span dir="ltr" className="font-semibold">
                  {deleteTarget.slug}
                </span>
              </div>
            ) : null}
            <label className="mt-5 block text-sm font-medium">
              شناسهٔ پنل برای تأیید
              <input
                autoFocus
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                value={confirmationSlug}
                onChange={(event) => setConfirmationSlug(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void confirmDelete();
                  }
                }}
                className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3 text-left focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={Boolean(savingId)}
                >
                  انصراف
                </Button>
              </Dialog.Close>
              <Button
                type="button"
                variant="danger"
                disabled={
                  !deleteTarget ||
                  Boolean(savingId) ||
                  confirmationSlug.trim().toLowerCase() !==
                    deleteTarget?.slug.toLowerCase()
                }
                onClick={() => void confirmDelete()}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                {savingId ? "در حال حذف…" : "حذف و قطع دسترسی"}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function TenantRow({
  tenant,
  saving,
  onUpdate,
  onDelete,
  onRestore,
}: {
  tenant: Tenant;
  saving: boolean;
  onUpdate: (changes: Partial<Pick<Tenant, "status" | "plan">>) => void;
  onDelete: () => void;
  onRestore: () => void;
}) {
  const [plan, setPlan] = useState(tenant.plan);
  const deleted = Boolean(tenant.deletedAt);

  return (
    <tr>
      <td className="px-4 py-3 font-medium">{tenant.name}</td>
      <td className="px-4 py-3">
        <span dir="ltr">{tenant.slug}</span>
        {tenant.domain ? (
          <span className="block text-xs text-app-muted" dir="ltr">
            {tenant.domain}
          </span>
        ) : null}
      </td>
      <td className="px-4 py-3">
        {!deleted ? (
          <div className="flex items-center gap-2">
            <select
              aria-label={`طرح ${tenant.name}`}
              value={plan}
              onChange={(event) =>
                setPlan(event.target.value as Tenant["plan"])
              }
              className="min-h-9 rounded border px-2"
            >
              <PlanOptions />
            </select>
            {plan !== tenant.plan ? (
              <Button
                size="sm"
                disabled={saving}
                onClick={() => onUpdate({ plan })}
              >
                ذخیره
              </Button>
            ) : null}
          </div>
        ) : (
          planLabels[tenant.plan]
        )}
      </td>
      <td className="px-4 py-3">
        <span
          className={`rounded-full px-2.5 py-1 text-xs ${tenant.status === "ACTIVE" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
        >
          {deleted
            ? "حذف نرم‌شده"
            : tenant.status === "ACTIVE"
              ? "فعال"
              : "معلق"}
        </span>
      </td>
      <td className="px-4 py-3">{formatJalaliDate(tenant.createdAt)}</td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {deleted ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={saving}
              onClick={onRestore}
            >
              {saving ? "در حال انجام…" : "بازیابی پنل"}
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant={tenant.status === "ACTIVE" ? "danger" : "secondary"}
                disabled={saving}
                onClick={() =>
                  onUpdate({
                    status: tenant.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                  })
                }
              >
                {saving
                  ? "در حال انجام…"
                  : tenant.status === "ACTIVE"
                    ? "تعلیق پنل"
                    : "فعال‌سازی"}
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={saving}
                onClick={onDelete}
              >
                حذف پنل
              </Button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}

function PlanOptions() {
  return (
    <>
      {(Object.keys(planLabels) as Tenant["plan"][]).map((plan) => (
        <option value={plan} key={plan}>
          {planLabels[plan]}
        </option>
      ))}
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
      />
    </label>
  );
}
