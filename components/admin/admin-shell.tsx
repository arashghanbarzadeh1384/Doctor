"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Button } from "@/components/ui/button";
import { AdminGuard } from "@/components/admin/admin-guard";

const links = [
  ["/admin/purchase-requests", "درخواست‌های خرید"],
  ["/admin/tenants", "کلینیک‌ها"],
  ["/admin/subscriptions", "اشتراک‌ها"],
  ["/admin/audit-logs", "گزارش امنیتی"],
  ["/admin/mrr", "MRR"],
  ["/admin/arr", "ARR"],
  ["/admin/churn", "Churn"],
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [themeLoaded, setThemeLoaded] = useState(false);

  useEffect(() => {
    if (window.localStorage.getItem("medica-dashboard-theme") === "dark") setTheme("dark");
    setThemeLoaded(true);
  }, []);

  useEffect(() => {
    if (!themeLoaded) return;
    window.localStorage.setItem("medica-dashboard-theme", theme);
    document.body.classList.toggle("dashboard-dark", theme === "dark");
    return () => document.body.classList.remove("dashboard-dark");
  }, [theme, themeLoaded]);

  return (
    <AdminGuard>
      <div className="admin-shell mx-auto min-h-screen max-w-[1440px] space-y-7 p-4 text-slate-900 sm:p-7" data-theme={theme}>
        <header className="space-y-5 rounded-[1.4rem] border border-[#e6edf5] bg-white p-5 shadow-[0_8px_32px_rgba(25,55,90,.035)] sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#3978bb]">Platform Admin</p>
              <h1 className="mt-1 text-xl font-bold tracking-tight">مدیریت سامانه</h1>
            </div>
            <Button
              variant="secondary"
              size="sm"
              aria-label={theme === "dark" ? "فعال‌کردن حالت روشن" : "فعال‌کردن حالت تاریک"}
              title={theme === "dark" ? "حالت روشن" : "حالت تاریک"}
              onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{theme === "dark" ? "حالت روشن" : "حالت تاریک"}</span>
            </Button>
          </div>
          <nav
            aria-label="ناوبری مدیریت سامانه"
            className="flex gap-2 overflow-x-auto pb-1"
          >
            {links.map(([href, label]) => (
              <Link
                key={href}
                href={href as Route}
                aria-current={pathname === href ? "page" : undefined}
                className={clsx(
                  "whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm transition-colors",
                  pathname === href
                    ? "bg-[#eaf3ff] font-semibold text-[#174b86]"
                    : "text-slate-600 hover:bg-[#f5f8fc] hover:text-[#174b86]",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </header>
        {children}
      </div>
    </AdminGuard>
  );
}
