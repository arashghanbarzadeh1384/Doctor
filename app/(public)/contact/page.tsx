"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, MessageSquareText } from "lucide-react";

const configuredContactEmail =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ?? "";
const contactEmail = /^[^\s@<>?&#]+@[^\s@<>?&#]+\.[^\s@<>?&#]+$/.test(
  configuredContactEmail,
)
  ? configuredContactEmail
  : "";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useSafeErrorState();
  const [success, setSuccess] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!contactEmail) {
      setError("راه ارتباطی برای ارسال پیام هنوز در سامانه پیکربندی نشده است.");
      return;
    }
    const subject = `پیام از وب‌سایت مدیکا کلینیک — ${name.trim()}`;
    const body = `نام: ${name.trim()}\nایمیل پاسخ‌گویی: ${email.trim()}\n\n${message.trim()}`;
    window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSuccess(
      "پیش‌نویس پیام در برنامهٔ ایمیل شما آماده شد. برای ارسال، آن را در برنامهٔ ایمیل تأیید کنید.",
    );
  }

  return (
    <div className="bg-app-background">
      <section className="border-b border-app-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-app-primary">
            <MessageSquareText className="size-4" aria-hidden="true" /> ارتباط
            با مدیکا کلینیک
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            چطور می‌توانیم کمک کنیم؟
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-app-muted">
            پرسش یا بازخوردتان را بنویسید. اگر راه ارتباطی در این استقرار
            پیکربندی شده باشد، پیش‌نویس پیام برایتان آماده می‌شود.
          </p>
        </div>
      </section>
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.7fr)] lg:py-16">
        <form
          onSubmit={submit}
          className="space-y-5 rounded-lg border border-app-border bg-white p-5 shadow-app sm:p-8"
        >
          <div>
            <label
              htmlFor="contact-name"
              className="block text-sm font-medium text-slate-800"
            >
              نام و نام خانوادگی
            </label>
            <input
              id="contact-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              required
              maxLength={120}
              className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3 focus:border-app-primary"
            />
          </div>
          <div>
            <label
              htmlFor="contact-email"
              className="block text-sm font-medium text-slate-800"
            >
              ایمیل برای پاسخ
            </label>
            <input
              id="contact-email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              maxLength={254}
              className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3 focus:border-app-primary"
            />
          </div>
          <div>
            <label
              htmlFor="contact-message"
              className="block text-sm font-medium text-slate-800"
            >
              پیام شما
            </label>
            <textarea
              id="contact-message"
              name="message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              required
              minLength={10}
              maxLength={4000}
              rows={6}
              aria-describedby="contact-message-help"
              className="mt-1.5 w-full rounded-app border border-slate-300 px-3 py-2 focus:border-app-primary"
            />
            <p
              id="contact-message-help"
              className="mt-1.5 text-xs text-app-muted"
            >
              حداقل ۱۰ نویسه بنویسید. اطلاعات پزشکی یا محرمانه ارسال نکنید.
            </p>
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-app border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
            >
              {error}
            </p>
          ) : null}
          {success ? (
            <p
              role="status"
              className="rounded-app border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
            >
              {success}
            </p>
          ) : null}
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-app bg-app-primary px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4a5a]"
          >
            آماده‌سازی پیام <Mail className="size-4" aria-hidden="true" />
          </button>
          {!contactEmail ? (
            <p className="text-xs leading-5 text-app-muted">
              ارسال پیام تا زمان تنظیم راه ارتباطی در این محیط غیرفعال است؛
              اطلاعات تماس ساختگی نمایش داده نمی‌شود.
            </p>
          ) : null}
        </form>
        <aside className="rounded-lg border border-app-border bg-white p-6">
          <h2 className="text-lg font-bold text-slate-950">
            می‌خواهید با محصول آشنا شوید؟
          </h2>
          <p className="mt-2 text-sm leading-7 text-app-muted">
            قابلیت‌های فعلی و ظرفیت پلن‌ها را ببینید یا فضای کاری مطب خود را
            راه‌اندازی کنید.
          </p>
          <div className="mt-5 flex flex-col items-start gap-3 text-sm font-semibold">
            <Link
              href="/features"
              className="inline-flex min-h-11 items-center gap-2 text-app-primary hover:underline"
            >
              قابلیت‌های محصول{" "}
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex min-h-11 items-center gap-2 text-app-primary hover:underline"
            >
              پلن‌ها و ظرفیت‌ها{" "}
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </section>
    </div>
  );
}
