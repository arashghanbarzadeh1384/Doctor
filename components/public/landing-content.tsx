import Link from "next/link";
import {
  CalendarCheck,
  FileHeart,
  Landmark,
  LockKeyhole,
  MessageSquareText,
  UsersRound,
} from "lucide-react";

const capabilities = [
  {
    title: "پروندهٔ بیمار",
    description: "ثبت و جست‌وجوی پرونده‌ها با جداسازی اطلاعات هر کلینیک.",
    icon: UsersRound,
  },
  {
    title: "نوبت‌دهی دقیق",
    description: "رزرو زمان پزشک با کنترل تداخل و وضعیت نوبت.",
    icon: CalendarCheck,
  },
  {
    title: "پروندهٔ الکترونیک",
    description:
      "ثبت شکایت اصلی، تشخیص، علائم حیاتی و نسخه در یک پروندهٔ منسجم.",
    icon: FileHeart,
  },
  {
    title: "مالی قابل پیگیری",
    description: "فاکتور، پرداخت، مانده و دفتر ثبت مالی برای تیم مجاز.",
    icon: Landmark,
  },
  {
    title: "پیامک عملیاتی",
    description: "صف پیامک با تلاش مجدد و کلید جلوگیری از ارسال تکراری.",
    icon: MessageSquareText,
  },
  {
    title: "امنیت چندمستأجری",
    description: "دسترسی مبتنی بر نقش، جداسازی tenant و ثبت رخدادهای حساس.",
    icon: LockKeyhole,
  },
];

export function LandingContent() {
  return (
    <div className="landing-experience">
      <section className="landing-hero">
        <div className="landing-hero-grid mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
          <div className="landing-hero-copy">
            <p className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-app-primary">
              مدیریت یکپارچهٔ کلینیک
            </p>
            <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl">
              تمرکز تیم درمان روی بیمار؛ کنترل عملیات با مدیکا کلینیک
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-app-muted">
              پروندهٔ بیمار، نوبت، اطلاعات بالینی، پرداخت و تیم درمان را در یک
              محیط فارسی و نقش‌محور مدیریت کنید.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="rounded-app bg-app-primary px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4a5a]"
              >
                راه‌اندازی کلینیک
              </Link>
              <Link
                href="/pricing"
                className="rounded-app border border-app-border bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                مشاهدهٔ پلن‌ها
              </Link>
            </div>
          </div>
          <section
            aria-label="نمای محصول"
            className="landing-product-preview rounded-lg border border-app-border bg-app-background p-4 shadow-app-md"
          >
            <div className="rounded-app border border-app-border bg-white p-4">
              <div className="flex items-center justify-between border-b border-app-border pb-3">
                <p className="font-bold">نمای عملیاتی</p>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-app-success">
                  دادهٔ زنده پس از ورود
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <PreviewCard
                  title="بیماران"
                  detail="جست‌وجو و پرونده‌ها"
                  icon={UsersRound}
                />
                <PreviewCard
                  title="نوبت‌ها"
                  detail="رزرو و پیگیری زمان"
                  icon={CalendarCheck}
                />
                <PreviewCard
                  title="پرونده الکترونیک"
                  detail="ویزیت و نسخه‌ها"
                  icon={FileHeart}
                />
                <PreviewCard
                  title="مالی"
                  detail="فاکتور و پرداخت"
                  icon={Landmark}
                />
              </div>
              <p className="mt-4 text-xs leading-5 text-app-muted">
                این پیش‌نمایش فقط ساختار بخش‌های واقعی محصول را نشان می‌دهد و
                هیچ بیمار، نوبت یا عدد ساختگی ندارد.
              </p>
            </div>
          </section>
        </div>
      </section>
      <section id="features" className="landing-feature-section mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-app-primary">
            ماژول‌های متصل
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">
            یک محیط روشن برای تیم درمان و پذیرش
          </h2>
          <p className="mt-3 leading-7 text-app-muted">
            هر ماژول بر اساس API و سطح دسترسی واقعی فعال می‌شود؛ هیچ عملیات
            موفقیت‌آمیز ساختگی نمایش داده نمی‌شود.
          </p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((capability) => {
            const Icon = capability.icon;
            return (
              <article
                key={capability.title}
                className="landing-capability-card rounded-app border border-app-border bg-white p-5 shadow-app"
              >
                <span className="inline-flex rounded-app bg-teal-50 p-2.5 text-app-primary">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-bold">{capability.title}</h3>
                <p className="mt-2 text-sm leading-6 text-app-muted">
                  {capability.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>
      <section className="landing-trust-section border-y border-app-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <article>
              <LockKeyhole className="size-6 text-app-primary" />
              <h2 className="mt-4 text-lg font-bold">
                حریم خصوصی در هستهٔ محصول
              </h2>
              <p className="mt-2 text-sm leading-6 text-app-muted">
                فیلتر tenant، کنترل نقش، CSRF و حسابرسی برای مسیرهای حساس در
                هستهٔ سامانه قرار دارند.
              </p>
            </article>
            <article>
              <CalendarCheck className="size-6 text-app-primary" />
              <h2 className="mt-4 text-lg font-bold">هماهنگی مسیر درمان</h2>
              <p className="mt-2 text-sm leading-6 text-app-muted">
                نوبت و پروندهٔ بالینی به یک بیمار، پزشک و کلینیک مشخص وابسته
                هستند.
              </p>
            </article>
            <article>
              <Landmark className="size-6 text-app-primary" />
              <h2 className="mt-4 text-lg font-bold">شفافیت مالی</h2>
              <p className="mt-2 text-sm leading-6 text-app-muted">
                پرداخت نقدی، فاکتور و دفتر مالی در مسیرهای مجاز و قابل حسابرسی
                نگه‌داری می‌شوند.
              </p>
            </article>
          </div>
        </div>
      </section>
      <section className="landing-cta mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:py-24">
        <h2 className="text-3xl font-bold tracking-tight">
          کلینیک خود را با یک فضای مستقل شروع کنید
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-app-muted">
          یک حساب مالک و tenant مستقل ایجاد کنید و مراحل راه‌اندازی را بر اساس
          نیاز کلینیک ادامه دهید.
        </p>
        <Link
          href="/register"
          className="mt-7 inline-flex rounded-app bg-app-primary px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4a5a]"
        >
          ساخت فضای کلینیک
        </Link>
      </section>
    </div>
  );
}

function PreviewCard({
  title,
  detail,
  icon: Icon,
}: {
  title: string;
  detail: string;
  icon: typeof UsersRound;
}) {
  return (
    <div className="rounded-app border border-app-border p-3">
      <Icon className="size-5 text-app-primary" />
      <p className="mt-3 text-sm font-semibold">{title}</p>
      <p className="mt-1 text-xs text-app-muted">{detail}</p>
    </div>
  );
}
