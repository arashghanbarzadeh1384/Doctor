"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { formatJalaliDate, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";

type AuditEntry = {
  _id: string;
  tenantId: string;
  actorUserId: string;
  action: string;
  target?: string;
  targetId?: string;
  ip?: string;
  createdAt: string;
};
async function json(response: Response) {
  const payload: unknown = await response.json();
  if (!response.ok)
    throw new Error(
      typeof payload === "object" && payload && "error" in payload
        ? String(payload.error)
        : "درخواست ناموفق بود.",
    );
  return payload;
}
export function AdminAuditLogViewer() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState("");
  const [tenant, setTenant] = useState("");
  const [filters, setFilters] = useState({ action: "", tenant: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 50;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (filters.action) params.set("action", filters.action);
      if (filters.tenant) params.set("tenantId", filters.tenant);
      const result = (await fetch("/api/admin/audit-logs?" + params, {
        cache: "no-store",
      }).then(json)) as { logs: AuditEntry[]; total: number };
      setItems(result.logs);
      setTotal(result.total);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "دریافت گزارش امنیتی ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, filters]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-app-muted">رویدادهای ثبت‌شدهٔ سامانه</p>
        <h2 className="mt-1 text-2xl font-bold">گزارش امنیتی</h2>
      </header>
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          setPage(1);
          setFilters({ action: action.trim(), tenant: tenant.trim() });
        }}
        className="grid gap-3 rounded-app border bg-white p-4 md:grid-cols-[1fr_1fr_auto]"
      >
        <label className="text-sm">
          نوع رویداد
          <input
            value={action}
            maxLength={120}
            onChange={(event) => setAction(event.target.value)}
            className="mt-1 min-h-11 w-full rounded border px-3"
          />
        </label>
        <label className="text-sm">
          شناسهٔ tenant
          <input
            value={tenant}
            onChange={(event) => setTenant(event.target.value)}
            dir="ltr"
            className="mt-1 min-h-11 w-full rounded border px-3"
          />
        </label>
        <div className="flex items-end gap-2">
          <Button type="submit">اعمال فیلتر</Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setAction("");
              setTenant("");
              setFilters({ action: "", tenant: "" });
              setPage(1);
            }}
          >
            پاک‌کردن
          </Button>
        </div>
      </form>
      <section className="overflow-hidden rounded-app border bg-white">
        {loading ? (
          <LoadingState label="در حال دریافت رویدادها…" />
        ) : items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[58rem] text-right text-sm">
                <thead className="bg-slate-50 text-app-muted">
                  <tr>
                    <th className="px-4 py-3">زمان</th>
                    <th className="px-4 py-3">رویداد</th>
                    <th className="px-4 py-3">بازیگر</th>
                    <th className="px-4 py-3">هدف</th>
                    <th className="px-4 py-3">Tenant</th>
                    <th className="px-4 py-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item._id}>
                      <td className="px-4 py-3">
                        {formatJalaliDate(item.createdAt, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-3 font-medium">{item.action}</td>
                      <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                        {item.actorUserId}
                      </td>
                      <td className="px-4 py-3">
                        {item.target || "—"}
                        {item.targetId ? (
                          <span className="mr-1 font-mono text-xs" dir="ltr">
                            {item.targetId}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                        {item.tenantId}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                        {item.ip || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="flex items-center justify-between border-t p-4 text-sm">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                قبلی
              </Button>
              <span>
                {formatNumber(page)} از {formatNumber(pageCount)} ·{" "}
                {formatNumber(total)} رویداد
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= pageCount}
                onClick={() => setPage(page + 1)}
              >
                بعدی
              </Button>
            </footer>
          </>
        ) : (
          <EmptyState
            title="رویدادی پیدا نشد"
            description="برای فیلتر انتخاب‌شده داده‌ای وجود ندارد."
          />
        )}
      </section>
    </section>
  );
}
