"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  ClipboardCheck,
  CircleDollarSign,
  FileText,
  LogOut,
  Menu,
  Moon,
  Pill,
  Settings,
  Stethoscope,
  Sun,
  Users,
  X,
  LayoutDashboard,
} from "lucide-react";
import { useEffect, useState } from "react";
import clsx from "clsx";
import * as Dialog from "@radix-ui/react-dialog";
import { useTenant } from "@/lib/tenant-context";
import { Button } from "@/components/ui/button";
import { LoadingState, PermissionDenied } from "@/components/ui/states";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { formatJalaliDate } from "@/lib/format";

type Item = {
  href: string;
  label: string;
  icon: typeof Users;
  roles: string[];
};

const navigation: Item[] = [
  {
    href: "/dashboard",
    label: "نمای کلی",
    icon: LayoutDashboard,
    roles: ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"],
  },
  {
    href: "/dashboard/patients",
    label: "بیماران",
    icon: Users,
    roles: ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"],
  },
  {
    href: "/dashboard/appointments",
    label: "نوبت‌ها",
    icon: CalendarDays,
    roles: ["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"],
  },
  {
    href: "/dashboard/emr",
    label: "پرونده الکترونیک",
    icon: FileText,
    roles: ["CLINIC_OWNER", "DOCTOR"],
  },
  {
    href: "/dashboard/prescriptions",
    label: "نسخه‌ها",
    icon: Pill,
    roles: ["CLINIC_OWNER", "DOCTOR"],
  },
  {
    href: "/dashboard/finance",
    label: "امور مالی",
    icon: CircleDollarSign,
    roles: ["CLINIC_OWNER", "RECEPTIONIST"],
  },
  {
    href: "/dashboard/settings",
    label: "منشی‌ها",
    icon: Settings,
    roles: ["CLINIC_OWNER"],
  },
  {
    href: "/dashboard/onboarding",
    label: "تنظیمات مطب",
    icon: ClipboardCheck,
    roles: ["CLINIC_OWNER"],
  },
];

function roleLabel(role: string) {
  if (role === "CLINIC_OWNER") return "پزشک اصلی";
  if (role === "DOCTOR") return "پزشک";
  if (role === "RECEPTIONIST") return "منشی";
  return "نقش غیرفعال";
}

function csrfHeaders(): Record<string, string> {
  const token = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrf_token="))
    ?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { userRole, isLoading, refresh } = useTenant();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [themeLoaded, setThemeLoaded] = useState(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("medica-dashboard-theme");
    if (savedTheme === "dark") setTheme("dark");
    setThemeLoaded(true);
  }, []);

  useEffect(() => {
    if (!themeLoaded) return;
    window.localStorage.setItem("medica-dashboard-theme", theme);
    document.body.classList.toggle("dashboard-dark", theme === "dark");
    return () => document.body.classList.remove("dashboard-dark");
  }, [theme, themeLoaded]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: csrfHeaders(),
      });
    } finally {
      await refresh();
      router.replace("/login");
      router.refresh();
    }
  }

  if (isLoading)
    return (
      <main className="mx-auto max-w-7xl p-6">
        <LoadingState label="در حال بررسی نشست…" />
      </main>
    );
  if (!userRole)
    return (
      <main className="mx-auto max-w-2xl p-6">
        <PermissionDenied />
      </main>
    );
  if (!["CLINIC_OWNER", "DOCTOR", "RECEPTIONIST"].includes(userRole))
    return (
      <main className="mx-auto max-w-2xl p-6">
        <PermissionDenied />
      </main>
    );

  const visibleItems = navigation.filter((item) =>
    item.roles.includes(userRole),
  );
  const title =
    visibleItems.find(
      (item) =>
        pathname === item.href ||
        (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`)),
    )?.label || "فضای کاری";

  const NavLinks = ({ mobile = false }: { mobile?: boolean }) => (
    <nav
      className="space-y-1.5"
      aria-label={mobile ? "ناوبری اصلی موبایل" : "ناوبری اصلی"}
    >
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href as Route}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            title={item.label}
            aria-label={item.label}
            className={clsx(
              "group flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors",
              active
                ? "bg-[#e9efff] text-slate-950 shadow-[0_2px_10px_rgba(5,10,25,.16)]"
                : "text-slate-300 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon
              className={clsx(
                "size-[18px]",
                active
                  ? "text-[#394ca2]"
                  : "text-slate-400 group-hover:text-white",
              )}
              aria-hidden="true"
            />
            <span>{item.label}</span>
            {active ? (
              <span className="dashboard-sidebar-active-dot mr-auto size-1.5 rounded-full bg-[#6379e8]" />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div
      className="dashboard-shell min-h-screen bg-[#f5f8fc] text-slate-900"
      data-theme={theme}
    >
      <aside className="dashboard-sidebar fixed inset-y-0 right-0 z-30 hidden w-64 flex-col bg-[#11131d] px-4 py-5 text-white shadow-[8px_0_32px_rgba(17,19,29,.12)] lg:flex">
        <Link
          href="/dashboard"
          className="mb-8 flex items-center gap-3 px-1"
          aria-label="مدیکا، صفحهٔ نمای کلی"
          title="مدیکا"
        >
          <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7385f6] to-[#4958ca] text-white shadow-md shadow-indigo-950/40">
            <Stethoscope className="size-5" />
          </span>
          <span>
            <strong className="block text-base tracking-wide">مدیکا</strong>
            <small className="mt-0.5 block text-[11px] text-slate-400">
              مدیریت هوشمند مطب
            </small>
          </span>
        </Link>
        <p className="mb-3 px-3 text-xs font-semibold text-slate-400">
          منوی اصلی
        </p>
        <NavLinks />
        <div className="mt-auto border-t border-white/10 pt-4">
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-white/[.06] p-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#7585f6]/20 text-sm font-bold text-[#c7ceff]">
              {roleLabel(userRole).slice(0, 1)}
            </span>
            <span className="min-w-0">
              <strong className="block text-sm">حساب کاربری</strong>
              <small className="mt-0.5 block text-xs text-slate-400">
                {roleLabel(userRole)}
              </small>
            </span>
          </div>
          <Button
            variant="ghost"
            aria-label={loggingOut ? "در حال خروج…" : "خروج از حساب"}
            title={loggingOut ? "در حال خروج…" : "خروج از حساب"}
            className="w-full justify-start text-slate-300 hover:bg-white/10 hover:text-white"
            disabled={loggingOut}
            onClick={() => void logout()}
          >
            <LogOut className="size-4" />
            <span>{loggingOut ? "در حال خروج…" : "خروج از حساب"}</span>
          </Button>
        </div>
      </aside>

      <div className="lg:pr-64">
        <header className="sticky top-0 z-20 flex min-h-[4.5rem] items-center gap-3 border-b border-[#e7edf5]/90 bg-white/90 px-4 backdrop-blur-xl sm:px-7">
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>
              <Button
                variant="secondary"
                size="sm"
                className="lg:hidden"
                aria-label="باز کردن منو"
              >
                <Menu className="size-5" />
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm lg:hidden" />
              <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,88vw)] flex-col bg-[#11131d] p-4 text-white shadow-2xl lg:hidden">
                <div className="mb-8 flex items-center justify-between border-b border-white/10 pb-4">
                  <Dialog.Title className="flex items-center gap-2 font-bold">
                    <Stethoscope className="size-5 text-[#aeb8ff]" /> مدیکا
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="بستن منو"
                      className="text-white"
                    >
                      <X className="size-5" />
                    </Button>
                  </Dialog.Close>
                </div>
                <Dialog.Description className="sr-only">
                  بخش‌های در دسترس حساب شما
                </Dialog.Description>
                <NavLinks mobile />
                <div className="mt-auto border-t border-white/10 pt-4">
                  <p className="mb-3 text-xs text-slate-400">
                    {roleLabel(userRole)}
                  </p>
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-slate-200"
                    disabled={loggingOut}
                    onClick={() => void logout()}
                  >
                    <LogOut className="size-4" />
                    {loggingOut ? "در حال خروج…" : "خروج از حساب"}
                  </Button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">
                فضای کاری {roleLabel(userRole)}
              </p>
              <h1 className="mt-0.5 truncate text-sm font-bold text-slate-800 sm:text-base">
                {title}
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-slate-500 md:block">
                {formatJalaliDate(new Date(), {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </span>
              <Button
                variant="secondary"
                size="sm"
                aria-label={
                  theme === "dark"
                    ? "فعال‌کردن حالت روشن"
                    : "فعال‌کردن حالت تاریک"
                }
                title={theme === "dark" ? "حالت روشن" : "حالت تاریک"}
                onClick={() =>
                  setTheme((current) => (current === "dark" ? "light" : "dark"))
                }
              >
                {theme === "dark" ? (
                  <Sun className="size-4" aria-hidden="true" />
                ) : (
                  <Moon className="size-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {theme === "dark" ? "حالت روشن" : "حالت تاریک"}
                </span>
              </Button>
              <div className="flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white">
                <NotificationCenter />
              </div>
              <span className="hidden size-9 items-center justify-center rounded-xl bg-[#eaf3ff] text-sm font-bold text-[#245b91] sm:flex">
                {roleLabel(userRole).slice(0, 1)}
              </span>
            </div>
          </div>
        </header>
        <main className="dashboard-content mx-auto min-h-[calc(100vh-4.5rem)] max-w-[1600px] p-4 sm:p-6 xl:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
