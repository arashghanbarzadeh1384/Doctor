"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Activity, Menu, ShieldCheck, X } from "lucide-react";

export function PublicSiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const links = [
    { href: "/features", label: "قابلیت‌ها" },
    { href: "/pricing", label: "تعرفه‌ها" },
    { href: "/contact", label: "تماس" },
    { href: "/blog", label: "وبلاگ" },
  ] as const;

  function navLinkClass(href: string) {
    const active = pathname === href;
    return `rounded-app px-3 py-2 transition-colors hover:bg-blue-50 hover:text-app-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary ${active ? "bg-blue-50 font-semibold text-app-primary" : "text-slate-600"}`;
  }

  return (
    <div className="min-h-screen bg-app-background text-app-foreground">
      <header className="public-site-header sticky top-0 z-30 border-b border-app-border bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/landing"
            className="flex items-center gap-2 font-bold text-app-primary"
          >
            <span className="rounded-app bg-blue-50 p-2">
              <Activity className="size-5" />
            </span>
            مدیکا کلینیک
          </Link>
          <nav
            className="hidden items-center gap-5 text-sm text-slate-600 sm:flex"
            aria-label="ناوبری عمومی"
          >
            {links.map(({ href, label }) => (
              <Link key={href} href={href} className={navLinkClass(href)} aria-current={pathname === href ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-app px-3 py-2 text-sm font-medium text-app-primary hover:bg-blue-50"
            >
              ورود
            </Link>
            <Link
              href="/register"
              className="rounded-app bg-app-primary px-3 py-2 text-sm font-medium text-white hover:bg-[#0b4a5a]"
            >
              شروع کنید
            </Link>
            <Dialog.Root>
              <Dialog.Trigger asChild>
                <button type="button" className="inline-flex size-11 items-center justify-center rounded-app border border-app-border text-slate-700 hover:bg-slate-50 sm:hidden" aria-label="باز کردن منوی سایت">
                  <Menu className="size-5" aria-hidden="true" />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40 sm:hidden" />
                <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-[min(21rem,88vw)] flex-col bg-white p-5 shadow-app-md transition-transform duration-200 data-[state=closed]:translate-x-full data-[state=open]:translate-x-0 sm:hidden">
                  <div className="flex items-center justify-between border-b border-app-border pb-4">
                    <Dialog.Title className="font-bold text-slate-950">ناوبری سایت</Dialog.Title>
                    <Dialog.Close asChild>
                      <button type="button" className="inline-flex size-11 items-center justify-center rounded-app text-slate-600 hover:bg-slate-100" aria-label="بستن منو">
                        <X className="size-5" aria-hidden="true" />
                      </button>
                    </Dialog.Close>
                  </div>
                  <nav className="flex flex-col gap-2 py-5 text-sm" aria-label="ناوبری عمومی موبایل">
                    {links.map(({ href, label }) => (
                      <Dialog.Close asChild key={href}>
                        <Link href={href} className={navLinkClass(href)} aria-current={pathname === href ? "page" : undefined}>
                          {label}
                        </Link>
                      </Dialog.Close>
                    ))}
                  </nav>
                  <Dialog.Close asChild>
                    <Link href="/login" className="mt-auto inline-flex min-h-11 items-center justify-center rounded-app border border-app-border px-4 py-2 text-sm font-semibold text-app-primary">
                      ورود به حساب
                    </Link>
                  </Dialog.Close>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-app-border bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-7 text-sm text-app-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>مدیکا کلینیک، نرم‌افزار یکپارچه برای مدیریت امن کلینیک.</p>
          <p className="flex items-center gap-2">
            <ShieldCheck
              className="size-4 text-app-success"
              aria-hidden="true"
            />
            دسترسی‌ها بر اساس نقش و کلینیک کنترل می‌شوند.
          </p>
        </div>
      </footer>
    </div>
  );
}
