import Link from "next/link";
import {
  Activity,
  CalendarCheck,
  FileHeart,
  Landmark,
  LockKeyhole,
  MessageSquareText,
  UsersRound,
} from "lucide-react";

const featureGroups = [
  {
    title: "مراقبت منسجم از بیمار",
    description:
      "اطلاعات پایه، نوبت‌ها، سوابق بالینی و فایل‌های بیمار را در یک پروندهٔ قابل پیگیری کنار هم ببینید.",
    items: [
      {
        title: "پروندهٔ بیمار",
        description: "ثبت، جست‌وجو و مشاهدهٔ اطلاعات بیمار.",
        icon: UsersRound,
      },
      {
        title: "پروندهٔ الکترونیک",
        description: "ثبت شکایت، تشخیص، علائم حیاتی و نسخه در سابقهٔ بیمار.",
        icon: FileHeart,
      },
      {
        title: "نوبت‌دهی",
        description: "برنامه‌ریزی نوبت با بررسی هم‌پوشانی زمان‌ها.",
        icon: CalendarCheck,
      },
    ],
  },
  {
    title: "مدیریت روشن‌تر مطب",
    description:
      "کارهای روزمرهٔ تیم را در محیطی فارسی و متناسب با نقش هر کاربر دنبال کنید.",
    items: [
      {
        title: "مالی و پرداخت",
        description: "مشاهدهٔ فاکتورها و پیگیری وضعیت پرداخت‌ها.",
        icon: Landmark,
      },
      {
        title: "پیامک‌های عملیاتی",
        description: "پیگیری وضعیت پیامک‌های ثبت‌شده در صف ارسال.",
        icon: MessageSquareText,
      },
      {
        title: "دسترسی نقش‌محور",
        description: "نمایش و کنترل بخش‌ها بر اساس نقش و فضای کاری پزشک.",
        icon: LockKeyhole,
      },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="bg-app-background">
      <section className="border-b border-app-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <p className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-app-primary">
            <Activity className="size-4" aria-hidden="true" />
            یک فضای کاری برای مدیریت روزمرهٔ مطب
          </p>
          <h1 className="mt-5 max-w-3xl text-3xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl">
            وقت تیم درمان را برای مراقبت از بیمار آزاد کنید
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-app-muted">
            مدیکا پزشک ابزارهایی برای مدیریت پرونده، نوبت، اطلاعات بالینی و
            پرداخت فراهم می‌کند؛ با رابط فارسی و دسترسی متناسب با نقش کاربران.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="min-h-11 rounded-app bg-app-primary px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4a5a]"
            >
              ساخت فضای کاری پزشک
            </Link>
            <Link
              href="/pricing"
              className="min-h-11 rounded-app border border-app-border bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              بررسی ظرفیت پلن‌ها
            </Link>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-7xl space-y-14 px-4 py-14 sm:px-6 lg:py-20">
        {featureGroups.map((group, groupIndex) => (
          <section
            key={group.title}
            aria-labelledby={`feature-group-${groupIndex}`}
          >
            <header className="max-w-2xl">
              <h2
                id={`feature-group-${groupIndex}`}
                className="text-2xl font-bold text-slate-950"
              >
                {group.title}
              </h2>
              <p className="mt-3 text-sm leading-7 text-app-muted">
                {group.description}
              </p>
            </header>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {group.items.map(({ title, description, icon: Icon }) => (
                <article
                  key={title}
                  className="rounded-lg border border-app-border bg-white p-6 shadow-app"
                >
                  <span className="inline-flex rounded-app bg-teal-50 p-3 text-app-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-app-muted">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </section>
        ))}
        <section
          className="rounded-lg bg-slate-900 px-6 py-10 text-white sm:px-10"
          aria-labelledby="features-cta-title"
        >
          <h2 id="features-cta-title" className="text-2xl font-bold">
            از یک فضای کاری منظم‌تر برای مطب شروع کنید
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-200">
            برای آشنایی با ظرفیت‌های فعلی، پلن‌ها را ببینید یا حساب پزشک خود را
            بسازید.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="min-h-11 rounded-app bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100"
            >
              شروع راه‌اندازی
            </Link>
            <Link
              href="/pricing"
              className="min-h-11 rounded-app border border-white/40 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              مشاهدهٔ پلن‌ها
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
