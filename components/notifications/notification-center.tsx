"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";

import Link from "next/link";
import type { Route } from "next";
import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { formatJalaliDate, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";

type Notice = { id: string; title: string; body: string; href: string; createdAt: string; read: boolean };
function csrf(): Record<string, string> { const token = document.cookie.split("; ").find((item) => item.startsWith("csrf_token="))?.split("=")[1]; return token ? { "x-csrf-token": decodeURIComponent(token) } : {}; }

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notice[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useSafeErrorState();

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch("/api/v1/notifications?limit=20", { cache: "no-store" });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error("دریافت اعلان‌ها ناموفق بود.");
      const result = payload as { notifications: Notice[]; unreadCount: number };
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "دریافت اعلان‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function markRead(id: string) {
    const response = await fetch("/api/v1/notifications/" + id, {
      method: "PATCH",
      headers: csrf()
    });
    if (!response.ok) throw new Error("به‌روزرسانی وضعیت اعلان ناموفق بود.");
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, read: true } : item));
    setUnreadCount((count) => Math.max(0, count - 1));
  }

  return <div className="relative">
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={"اعلان‌ها، " + formatNumber(unreadCount) + " خوانده‌نشده"}
      aria-expanded={open}
      aria-controls="dashboard-notification-panel"
      onClick={() => { setOpen((value) => !value); if (!open) void load(); }}
      className="relative"
    >
      <Bell className="size-5" aria-hidden="true" />
      {unreadCount > 0 ? <span className="absolute -left-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] leading-5 text-white">{unreadCount > 99 ? "99+" : formatNumber(unreadCount)}</span> : null}
    </Button>
    {open ? <section id="dashboard-notification-panel" aria-label="مرکز اعلان‌ها" className="absolute left-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-app border border-app-border bg-white shadow-app-md">
      <header className="flex items-center justify-between border-b border-app-border p-4"><h2 className="font-bold">اعلان‌ها</h2><span className="text-xs text-app-muted">{formatNumber(unreadCount)} خوانده‌نشده</span></header>
      {loading ? <p className="p-4 text-sm text-app-muted" role="status">در حال دریافت…</p> : error ? <div className="p-4"><p role="alert" className="text-sm text-rose-800">{error}</p><Button className="mt-2" size="sm" variant="secondary" onClick={() => void load()}>تلاش دوباره</Button></div> : notifications.length === 0 ? <p className="p-5 text-center text-sm text-app-muted">اعلان جدیدی ندارید.</p> : <ul className="max-h-[min(65vh,28rem)] divide-y divide-slate-100 overflow-y-auto">{notifications.map((item) => <li key={item.id} className={item.read ? "bg-white" : "bg-teal-50/60"}><Link href={item.href as Route} onClick={() => { if (!item.read) void markRead(item.id).catch((reason) => setError(reason instanceof Error ? reason.message : "خطا")); setOpen(false); }} className="block p-4 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700"><span className="flex items-start justify-between gap-3"><span className="font-medium text-slate-900">{item.title}</span>{!item.read ? <span className="mt-1 size-2 shrink-0 rounded-full bg-teal-700" aria-label="خوانده‌نشده"/> : null}</span>{item.body ? <span className="mt-1 block text-sm text-slate-600">{item.body}</span> : null}<time className="mt-2 block text-xs text-app-muted">{formatJalaliDate(item.createdAt, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</time></Link></li>)}</ul>}
    </section> : null}
  </div>;
}
