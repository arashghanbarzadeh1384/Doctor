import Link from "next/link";
import { Check } from "lucide-react";
import { PLAN_LIMITS, type TenantPlan } from "@/lib/plan-limits";
import { formatNumber } from "@/lib/format";

const names: Record<TenantPlan, string> = {
  BASIC: "پایه",
  PRO: "حرفه‌ای",
  PREMIUM: "پریمیوم",
  CLINIC: "کلینیک",
};
const descriptions: Record<TenantPlan, string> = {
  BASIC: "برای شروع کار کلینیک‌های کوچک",
  PRO: "برای تیم‌های درمانی در حال رشد",
  PREMIUM: "برای عملیات گسترده‌تر و قابلیت‌های پیشرفته",
  CLINIC: "برای مجموعه‌های چندپزشکی با ظرفیت بالا",
};

function storageLabel(bytes: number) {
  if (bytes >= 1_099_511_627_776) return "۱ ترابایت";
  if (bytes >= 1_073_741_824)
    return formatNumber(bytes / 1_073_741_824) + " گیگابایت";
  return formatNumber(bytes) + " بایت";
}

export function PricingContent() {
  const plans = Object.entries(PLAN_LIMITS) as Array<
    [TenantPlan, (typeof PLAN_LIMITS)[TenantPlan]]
  >;
  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
      <header className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold text-app-primary">
          پلن‌های قابل‌اعمال در سامانه
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          ظرفیت‌ها روشن، اعمال‌شده و قابل‌مشاهده‌اند
        </h1>
        <p className="mt-4 text-sm leading-7 text-app-muted">
          این جدول از تنظیمات سروری سهمیه‌ها خوانده می‌شود. مبلغ نهایی و چرخهٔ
          پرداخت تا زمان پیکربندی تجاری، در محصول عددسازی نمی‌شود.
        </p>
      </header>
      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {plans.map(([plan, definition]) => (
          <article
            key={plan}
            className="flex flex-col rounded-lg border border-app-border bg-white p-6 shadow-app"
          >
            <div>
              <p className="text-sm font-semibold text-app-primary">
                {names[plan]}
              </p>
              <p className="mt-2 text-sm leading-6 text-app-muted">
                {descriptions[plan]}
              </p>
              <p className="mt-5 text-lg font-bold text-slate-950">
                قیمت‌گذاری قراردادی
              </p>
              <p className="mt-1 text-xs text-app-muted">
                برای تعیین مبلغ و روش پرداخت با تیم محصول تماس بگیرید.
              </p>
            </div>
            <ul className="mt-6 space-y-3 border-t border-app-border pt-5 text-sm text-slate-700">
              <PlanLine
                text={
                  formatNumber(definition.quotas.patients) + " پروندهٔ بیمار"
                }
              />
              <PlanLine
                text={formatNumber(definition.quotas.users) + " حساب تیم درمان"}
              />
              <PlanLine
                text={
                  storageLabel(definition.quotas.storageBytes) +
                  " فضای فایل پزشکی"
                }
              />
              <PlanLine
                text={
                  formatNumber(definition.quotas.smsMonthly) + " پیامک در ماه"
                }
              />
              <PlanLine
                text={
                  definition.features.customSmsGateway
                    ? "پیکربندی gateway پیامک"
                    : "gateway اختصاصی پیامک ندارد"
                }
              />
              <PlanLine
                text={
                  definition.features.patientImport
                    ? "ورود گروهی بیمار در پلن"
                    : "ورود گروهی بیمار در این پلن نیست"
                }
              />
              <PlanLine
                text={
                  definition.features.advancedFinance
                    ? "قابلیت مالی پیشرفته در پلن"
                    : "قابلیت مالی پیشرفته در این پلن نیست"
                }
              />
            </ul>
            <Link
              href={`/register?plan=${plan}`}
              className="mt-7 rounded-app bg-app-primary px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#0b4a5a]"
            >
              شروع با پلن {names[plan]}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

function PlanLine({ text }: { text: string }) {
  return (
    <li className="flex gap-2">
      <Check
        className="mt-0.5 size-4 shrink-0 text-app-success"
        aria-hidden="true"
      />
      <span>{text}</span>
    </li>
  );
}
