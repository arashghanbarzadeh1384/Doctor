# گزارش پیشرفت و اعتبارسنجی پروژه

تاریخ: ۲۰ سپتامبر ۲۰۲۶

این گزارش وضعیت فعلی مخزن و کارهای دو مرحلهٔ اخیر را ثبت می‌کند. پروژه کامل نشده و برای بهره‌برداری پزشکی/مالی تأیید نشده است. وجود مسیر، مدل یا فایل مستندات به‌تنهایی اثبات عملکرد کامل نیست.

## ۱. کارهای انجام‌شده در ادامهٔ فعلی

### ثبت تراکنشی پرداخت نقدی

- سرویس `lib/payments.ts` اضافه شد و مسیر تأیید پرداخت به آن متصل شد.
- وضعیت پرداخت، مانده و وضعیت فاکتور، رکورد دفتر مالی و رخداد حسابرسی در یک session و تراکنش MongoDB نوشته می‌شوند.
- تأیید پرداختی که قبلاً پردازش شده، تأیید دستی پرداخت غیرنقدی، پرداخت فاکتور بسته و پرداخت بیش از مانده رد می‌شوند.
- جست‌وجوی پرداخت و فاکتور هر دو شناسهٔ مستأجر را دارند.
- خطای ثبت دفتر مالی یا حسابرسی از callback تراکنش خارج می‌شود تا تراکنش لغو شود؛ اثبات این رفتار روی MongoDB واقعی هنوز اجرا نشده است.
- فیلتر وضعیت هنگام ساخت پرداخت اصلاح شد تا با `sanitizeFilter` تداخل نداشته باشد.
- ایندکس یکتای مرجع پرداخت به partial index تغییر کرد تا پرداخت‌های بدون مرجع بتوانند در یک مستأجر هم‌زمان وجود داشته باشند.
- ایندکس یکتا برای رکورد PAYMENT مربوط به هر پرداخت اضافه شد. محدودیت در برابر ویرایش مستقیم توسط مدیر دیتابیس، پیاده‌سازی نشده است.

### محیط آزمون یکپارچه و CI

- healthcheck جدید `scripts/mongo-health.js` راه‌اندازی replica set و انتخاب primary قابل‌نوشتن را بررسی می‌کند.
- Compose اصلی و تست از این healthcheck استفاده می‌کنند. در محیط اصلی، میزبان عضو replica set برابر `mongo:27017` است.
- پورت MongoDB تست فقط روی loopback میزبان منتشر می‌شود.
- CI به‌جای سرویس MongoDB مستقل، همان Compose تست را با انتظار برای سلامت راه‌اندازی می‌کند.
- ترتیب CI: نصب، تهیه Chromium، lint، typecheck، واحد، امنیت، راه‌اندازی MongoDB، یکپارچه، build و E2E؛ در خطا لاگ و در پایان پاک‌سازی منابع تست دارد.
- هر مجموعهٔ یکپارچه یک دیتابیس تصادفی `clinic_test_*` دارد. پاک‌سازی بین تست‌ها فقط اسناد را حذف می‌کند؛ ایندکس‌ها باقی می‌مانند. teardown فقط دیتابیس تولیدشدهٔ همان مجموعه را حذف می‌کند.
- تست رقابت نوبت از دو درخواست ساخت مدل به ده درخواست افزایش یافت؛ انتظار یک موفقیت و نه خطای duplicate-key دارد. این تست هنوز درخواست HTTP کامل نیست.
- پنج تست مالی واقعی برای رقابت تأیید، جلوگیری از پرداخت اضافه، rollback در خطای دفتر مالی، جداسازی مستأجر و رد تأیید نامعتبر اضافه شد.
- هفت تست امنیتی با دیتابیس شبیه‌سازی‌شده، انتقال session به همهٔ نوشتن‌ها و قواعد رد تأیید را بررسی می‌کنند.

## ۲. اصلاحات فایل پزشکی در مرحلهٔ قبل

- امضای اولیهٔ PDF، JPEG و PNG با MIME اعلام‌شده بررسی می‌شود.
- مسیر و نویسه‌های کنترلی در نام فایل رد می‌شوند؛ کلید ذخیره‌سازی به ساختار مستأجر/نام تولیدشده محدود است.
- فایل با حالت ایجاد انحصاری و درخواست سطح دسترسی خصوصی ذخیره می‌شود. اعمال مجوز واقعی در ویندوز تابع ACL سیستم است.
- دانلود، نام فارسی را با UTF-8 در Content-Disposition ارسال می‌کند و headerهای منع کش، nosniff و CSP محدودکننده دارد.
- دانلود حسابرسی می‌شود و شکست ثبت metadata باعث تلاش برای حذف فایل ذخیره‌شده می‌شود.
- تست‌های واقعی filesystem و تست‌های API با دیتابیس شبیه‌سازی‌شده اضافه شده‌اند.
- بررسی امضا جای اسکن بدافزار یا اعتبارسنجی کامل ساختار سند را نمی‌گیرد. قطع پردازش بین نوشتن فایل و metadata همچنان به راهکار بازیابی فایل‌های بدون رکورد نیاز دارد.

## ۳. نتیجهٔ واقعی کنترل‌ها

در جدول، FAIL شامل گیت اجرا‌نشده یا بدون مدرک کافی هم هست؛ علت هر مورد صریح نوشته شده است. نتایج قبلی مرورگر به‌عنوان نتیجهٔ اجرای این مرحله گزارش نمی‌شوند.

| Gate | PASS / FAIL | Evidence |
| --- | --- | --- |
| Install | FAIL | در این مرحله دوباره اجرا نشد؛ از وابستگی‌های نصب‌شده استفاده شد. |
| Lint | PASS | `npm run lint` با exit code صفر. |
| Typecheck | PASS | `npm run typecheck` با exit code صفر. |
| Unit | PASS | ۵ فایل، ۸ تست موفق. |
| Integration | FAIL | دو مجموعه در setup به‌علت نبود TEST_MONGODB_URI شکست خوردند؛ ۷ تست اجرا نشدند. |
| E2E | FAIL | در این مرحله اجرا نشد؛ پوشش موجود قبلی فقط سناریوهای سطحی عمومی است. |
| Security | PASS | ۵ فایل، ۳۰ تست موفق؛ جایگزین ممیزی جامع یا آزمون واقعی DB نیست. |
| Build | PASS | build تولیدی Next.js موفق، ۴۹ خروجی صفحه/مسیر تولید شد. |
| Browser | FAIL | مرور دستی و سناریوهای کامل احراز هویت‌شده در این مرحله انجام نشد. |
| Tenant Isolation | FAIL | تست‌های شبیه‌سازی‌شده موفق‌اند؛ اثبات جامع واقعی DB موجود نیست. |
| File Security | FAIL | تست‌های فعلی موفق‌اند؛ مجموعهٔ جامع واقعی و اسکن بدافزار کامل نیست. |
| Appointment Concurrency | FAIL | تست واقعی ۱۰ درخواست اضافه شد؛ بدون MongoDB اجرا نشده است. |
| Worker | FAIL | اجرای مستقل و تست یکپارچهٔ واقعی انجام نشده است. |
| Docker | FAIL | docker و mongod در PATH این دستگاه یافت نشدند؛ کانتینرها اجرا نشدند. |
| CI | FAIL | تنظیمات اصلاح شده؛ اجرای موفق در runner راه‌دور مشاهده نشده است. |
| UI/UX | FAIL | صفحات ناقص و جریان‌های محصول تکمیل‌نشده باقی‌اند. |

وضعیت Git و diff به‌دلیل خطای `fatal: cannot change to 'C:/Users/ARASH_LAPTOP'` قابل دریافت نبود. reset، checkout، commit یا push انجام نشد.

## ۴. اجرای آزمون واقعی

با Docker Compose در محیط دارای Docker:

```powershell
docker compose -f docker-compose.test.yml up -d
docker compose -f docker-compose.test.yml up -d --wait --wait-timeout 120
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/?directConnection=true&replicaSet=rs0'
npm run test:integration
```

در شل POSIX بعد از آماده‌شدن کانتینر:

```sh
TEST_MONGODB_URI='mongodb://127.0.0.1:27018/?directConnection=true&replicaSet=rs0' npm run test:integration
```

اتصال باید مخصوص محیط آزمایش باشد. تست‌ها دیتابیس موقت می‌سازند و حذف می‌کنند. توقف محیط تست پس از پایان: `docker compose -f docker-compose.test.yml down -v`؛ این فرمان فقط برای Compose تست است.

فرمان‌های دیگر: `npm run lint`، `npm run typecheck`، `npm run test:unit`، `npm run test:security`، `npm run build` و `npm run test:e2e`. فرمان `npm test` مجموعه‌های واحد، امنیت و یکپارچه را در بر می‌گیرد و بدون MongoDB قابل موفق‌شدن نیست.

## ۵. اجزای موجود و محدودیت‌ها

مدل‌ها: Tenant، User، Patient، Appointment، EMR، Invoice، Payment، LedgerEntry، MedicalFile، Subscription، Notification و AuditLog. نام کالکشن‌ها توسط Mongoose از نام مدل‌ها ساخته می‌شود.

APIهای موجود:

- `/api/auth/{register,login,logout,me,forgot-password,reset-password}`
- `/api/v1/patients` و `/api/v1/patients/[id]`
- `/api/v1/appointments` و `/api/v1/appointments/[id]`
- `/api/v1/emr` و `/api/v1/emr/[id]`
- `/api/v1/files` و `/api/v1/files/[id]`
- `/api/v1/staff` و `/api/v1/staff/[id]`
- `/api/v1/onboarding`
- `/api/v1/finance/{invoices,payments,subscriptions}` و `/api/v1/finance/payments/[id]`
- `/api/admin/{tenants,subscriptions,audit-logs,mrr,arr,churn}`
- `/api/system/sms/{queue,run}`، `/api/webhooks/[provider]` و `/api/health`

صفحات موجود: `/`، `/landing`، `/features`، `/pricing`، `/blog`، `/contact`؛ صفحات ورود، ثبت‌نام و بازیابی رمز؛ `/dashboard/{patients,appointments,emr,prescriptions,finance,settings}`؛ `/admin/{tenants,subscriptions,audit-logs,mrr,arr,churn}`. بسیاری از این صفحات هنوز رابط عملیاتی کامل ندارند.

کنترل‌های قبلی شامل JWT، بررسی نسخهٔ نشست، مجوزهای نقش، فیلتر مستأجر، مالکیت پروندهٔ بیمار، CSRF، محدودسازی درخواست، hash توکن بازیابی و ایندکس رزرو نوبت است. ارزیابی جامع تمام endpointها، BOLA/IDOR و همهٔ خطاها هنوز کامل نیست.

## ۶. عملیات، مهاجرت و استقرار

- تأیید نقدی به replica set نیاز دارد؛ MongoDB مستقل تراکنش چندسندی را اجرا نمی‌کند. خطا موفقیت پرداخت تلقی نمی‌شود.
- دیتابیس موجود ممکن است ایندکس قدیمی `tenantId_1_providerReference_1` را با گزینهٔ sparse داشته باشد. قبل از استقرار، نسخهٔ پشتیبان بگیرید، نوشتن مالی را متوقف کنید، ایندکس و داده‌های تکراری را بررسی کنید و در مهاجرت کنترل‌شده آن را با تعریف partial موجود در مدل جایگزین کنید. افزودن ایندکس یکتای دفتر مالی هم نیازمند بررسی رکوردهای تکراری است. هیچ مهاجرت مخرب روی دادهٔ کاربر اجرا نشده است.
- Dockerfile وب و worker و Compose موجودند؛ اجرای آن‌ها اینجا تأیید نشده است. فضای فایل خصوصی در Compose وب هنوز volume پایدار ندارد و باید پیش از بهره‌برداری رفع شود.
- worker با `npm run worker` اجرا می‌شود و صف پیامک را دوره‌ای پردازش می‌کند. اعتبارسنجی retries، idempotency و بسته‌شدن واقعی اتصال DB هنگام shutdown باقی است.
- متغیرهای اصلی: `JWT_SECRET`، `MONGODB_URI`، `NEXT_PUBLIC_APP_BASE_URL`، `SESSION_COOKIE_SECURE`، `SESSION_TTL_DAYS`، `PRIVATE_UPLOAD_DIR`، `MAX_MEDICAL_FILE_BYTES`، `REDIS_URL` و `SMS_WORKER_INTERVAL_MS`.
- تنظیمات پیامک: `KAVE_NEGAR_API_KEY`، `KAVE_NEGAR_TEMPLATE_ID`، `FARAZSMS_API_KEY`، `WEBHOOK_KAVE_SECRET` و `WEBHOOK_FARAZ_SECRET`. مقدار محرمانه‌ای در این گزارش درج نشده است. حالت نبود سرویس واقعی نباید موفقیت ارسال تلقی شود.
- اتصال Redis به محدودسازی درخواست هنوز تأیید/تکمیل نشده است. کلیدهای محیط در `lib/env.ts` و نمونهٔ `.env.example` قرار دارند.
- نسخهٔ پشتیبان باید هم MongoDB و هم فضای فایل خصوصی را با زمان سازگار پوشش دهد. ابزارهای `mongodump` و `mongorestore` می‌توانند برای محیط آزمایشی بازیابی استفاده شوند؛ هیچ backup یا restore در این مرحله اجرا نشده است.
- بازیابی ابتدا در دیتابیس و فضای فایل جدا انجام شود؛ شمار رکوردها، ارتباط فایل‌ها، ایندکس‌ها، ماندهٔ مالی و ورود کاربران بررسی شود. فرایند خودکار و تمرین بازیابی هنوز موجود نیست.
- لاگ خطای worker و AuditLog موجودند؛ مانیتورینگ بیرونی، هشدار خطا، ظرفیت دیسک، تأخیر صف و تمرین پاسخ به رخداد تکمیل نشده‌اند.

## ۷. کارهای باقی‌مانده

۱. اجرای موفق MongoDB integration و رقابت نوبت/پرداخت در محیط واقعی و مشاهدهٔ CI.
۲. تکمیل رابط و مدیریت کارکنان، ساعت کاری و دسترس‌پذیری پزشک با تست مجوزها.
۳. رابط هفت‌مرحله‌ای onboarding، ورود CSV امن، خطای ردیفی و ازسرگیری جریان.
۴. اعمال محدودیت پلن بیمار، کاربر، فضای ذخیره‌سازی، پیامک و قابلیت‌ها در سرور.
۵. تکمیل refund، تخفیف، رسید، گزارش مالی، export و اتصال پرداخت واقعی با webhook معتبر.
۶. رابط فایل و آزمایش واقعی مجوز فایل، راهکار بدافزار و بازیابی فایل‌های بدون رکورد.
۷. حذف صفحات ناقص، تکمیل فارسی/RTL/جلالی و اعتبارسنجی موبایل و دسترس‌پذیری.
۸. گسترش E2E به کل جریان‌های بیمار، نوبت، پرونده، مالی، مدیر و onboarding.
۹. آزمون مستقل worker، idempotency، retry، shutdown و ارائه‌دهندگان پیامک.
۱۰. تکمیل ممیزی endpointها، کنترل‌های عملیاتی، بازبینی ۱۴ سند قبلی و همهٔ گیت‌های نهایی.

گزارش `docs/final-gap-report.md` نیز با این checkpoint به‌روزرسانی شد. نتیجهٔ این مرحله پیشرفت در امنیت ثبت مالی و آزمون‌پذیری است؛ اعلام پایان پروژه نیست.

## ۸. checkpoint مدیریت تیم و محدودیت پلن

این بخش در همان تاریخ ۲۰ سپتامبر ۲۰۲۶ انجام شد و خروجی مرحلهٔ فعلی است.

### مدیریت کارکنان

- مسیر `/dashboard/settings` اکنون رابط فارسی/RTL مدیریت تیم دارد؛ فهرست اعضا، افزودن عضو، ویرایش، انتخاب نقش، ساعات کاری هفتگی، غیرفعال‌سازی و پیام‌های loading/empty/error/success را ارائه می‌دهد.
- عملیات رابط به APIهای محافظت‌شدهٔ `/api/v1/staff` متصل است. کلید CSRF از cookie خوانده و تنها برای درخواست‌های تغییر وضعیت ارسال می‌شود.
- نقش‌های قابل‌انتخاب فقط پزشک، پذیرش و حسابدار هستند. توضیح سطح دسترسی هر نقش در رابط نشان داده می‌شود.
- اعتبارسنجی سرور نام، ایمیل، تلفن، رمز، نقش و ساعات کاری را سخت‌گیرانه‌تر کرد: فیلد ناشناخته، روز تکراری و بازهٔ پایان قبل یا برابر شروع رد می‌شوند.
- خطای یکتایی اطلاعات تماس به پاسخ ۴۰۹ نگاشت می‌شود. تغییر نقش یا وضعیت sessionVersion را افزایش می‌دهد و نشست قبلی عضو را باطل می‌کند.
- API فهرست کارکنان دیگر از فیلتر نقش ناسازگار با `sanitizeFilter` استفاده نمی‌کند.
- دعوت‌نامه، تحویل امن رمز اولیه، فعال‌سازی دوباره، فیلتر/صفحه‌بندی تیم و تقویم دسترس‌پذیری پزشک هنوز پیاده‌سازی نشده‌اند.

### محدودیت پلن و احراز هویت

- فایل `lib/plan-limits.ts` حدود سروری BASIC، PRO، PREMIUM و CLINIC را تعریف می‌کند: بیمار، حساب کارکنان، فضای فایل و پیامک ماهانه.
- ایجاد بیمار، افزودن کارمند، آپلود فایل و صف پیامک پیش از نوشتن، سهمیهٔ tenant را بررسی می‌کنند. تنظیم gateway پیامک غیر از NONE در onboarding فقط برای پلن دارای قابلیت custom SMS مجاز است.
- آزمون امنیتی مسیر مستقیم `POST /api/v1/patients` تأیید می‌کند که رد سهمیه، ایجاد بیمار را متوقف و پاسخ ۴۰۳ برمی‌گرداند.
- شمارش سهمیه‌ها read-then-write است. بنابراین در بار هم‌زمان، تضمین دقیق «هرگز بیشتر از سقف» هنوز اثبات نشده؛ برای آن باید counterهای اتمیک یا تراکنش و آزمون MongoDB واقعی افزوده شود.
- tenantهای قدیمی ممکن است تعداد واقعی مصرف‌شده را بالاتر از مقدار جاری داشته باشند؛ پیش از فعال‌سازی سخت سقف‌های جدید، reconciliation داده لازم است.
- cookieهای login و register اصلاح شدند: `session_token` اکنون HttpOnly است و `csrf_token` قابل‌خواندن برای الگوی double-submit است. وضعیت قبلی معکوس بود.

### نتایج این checkpoint

| Gate | PASS / FAIL | Evidence |
| --- | --- | --- |
| Lint | PASS | `npm run lint` پس از تغییرات اجرا شد. |
| Typecheck | PASS | `npm run typecheck` پس از تغییرات اجرا شد. |
| Unit | PASS | ۷ فایل، ۱۸ تست موفق شامل validation و limits. |
| Security | PASS | ۸ فایل، ۳۵ تست موفق شامل cookie، quota و staff authorization. |
| Build | PASS | `npm run build` پس از این تغییرات موفق شد؛ `/dashboard/settings` در خروجی تولیدی با 3.58 kB ساخته شد. |
| Integration | FAIL | بدون `TEST_MONGODB_URI` و Docker/Mongo محلی اجرا نمی‌شود. |
| Browser/E2E | FAIL | جریان authenticated مدیریت کارکنان در مرورگر اجرا نشده است. |

فایل‌های اصلی این مرحله: `app/(dashboard)/dashboard/settings/staff-management.tsx`، `app/api/v1/staff/route.ts`، `app/api/v1/staff/[id]/route.ts`، `lib/staff.ts`، `lib/plan-limits.ts`، `app/api/v1/patients/route.ts`، `app/api/v1/files/route.ts`، `lib/sms-queue.ts`، `app/api/auth/login/route.ts` و `app/api/auth/register/route.ts`.

### اجرای کامل تست‌ها

فرمان `npm test` در همین checkpoint اجرا شد. نتیجه: ۱۵ فایل موفق، ۵۳ تست موفق و ۷ تست MongoDB اجرا‌نشده؛ دو suite integration با exit code ۱ خاتمه یافتند، فقط به‌دلیل اینکه `TEST_MONGODB_URI` تنظیم نشده بود. این شکست یک assertion محصول یا تست واحد/امنیتی نیست. اجرای پشتیبانی‌شده در محیط Docker در بخش ۴ همین گزارش آمده است.

## ۹. checkpoint پیاده‌سازی UI/UX

گزارش کامل این بخش در `docs/ui-final-report.md` است. رابط عمومی، فرم‌های
auth، shell پاسخ‌گو، dashboard واقعی، صفحهٔ بیماران، صفحهٔ نوبت‌ها و مدیریت
تیم ایجاد یا تکمیل شدند. این UI تنها از APIهای واقعی استفاده می‌کند؛ داده یا
عدد ساختگی نمایش نمی‌دهد. یک endpoint امن برای گزینه‌های نوبت نیز اضافه شد.

نتایج واقعی: lint، typecheck، ۱۸ تست واحد، ۳۵ تست امنیتی و build تولیدی با ۵۱
route پاس شدند. اعتبارسنجی مرورگر انجام نشد: کنترل Chrome در این محیط هنگام
ایجاد kernel با خطای Windows access denied متوقف شد. بنابراین UI/UX STATUS
برابر PARTIAL است. صفحات EMR، نسخه، مالی، onboarding، فایل، admin و چند صفحهٔ
عمومی هنوز تکمیل نشده‌اند.

## Remediation update — 2026-09-27

این الحاقیه وضعیت را پس از اصلاحات جدید ثبت می‌کند؛ بخش‌های قبلی گزارش، checkpointهای تاریخی هستند.

- سهمیهٔ بیمار، کارمند، واردسازی بیمار، metadata فایل و SMS اکنون در تراکنش tenant بررسی می‌شود. تراکنش با تغییر `quotaRevision` همان tenant، نوشتن‌های هم‌زمان را سری می‌کند؛ این مقدار counter مصرف نیست.
- ثبت tenant و clinic owner در یک تراکنش انجام می‌شود و برای rollback، slug تکراری و رقابت سهمیه تست integration واقعی MongoDB اضافه شده است.
- middleware از Web Crypto سازگار با Edge استفاده می‌کند؛ مسیر webhook فقط با HMAC، timestamp، replay protection و idempotency قابل پردازش است؛ reset token یک‌بارمصرف و SMS recovery دارای شناسهٔ تلاش یکتا است.
- کوکی نشست در `NODE_ENV=production` مستقل از مقدار flag پیکربندی با `Secure` صادر می‌شود؛ تست واحد سیاست محیطی اضافه شد.
- Worker برای jobهای `PROCESSING` lease ده‌دقیقه‌ای دارد؛ موارد منقضی‌شده به‌جای ارسال مجدد کورکورانه با وضعیت نامطمئن `FAILED` می‌شوند تا احتمال SMS تکراری کاهش یابد. مسیر خاموشی اتصال Mongo را می‌بندد؛ تست واقعی DB هنوز به‌علت محدودیت Mongo اجرا نشده است.
- `npm run lint`, `npm run typecheck`, `npm run test:unit` (۲۴ تست), `npm run test:security` (۴۹ تست) و `npm run build` با exit code صفر اجرا شدند.
- E2E فعلی: با Chrome نصب‌شده و dev server جداگانه روی `3101`، هر دو تست موجود پاس شدند و `npx playwright test` با exit code صفر تمام شد. مسیر مدیریت‌شدهٔ webServer در این محیط teardown timeout دارد؛ پوشش E2E همچنان فقط عمومی/دسترسی است.
- `npm test`: در checkpoint پیشین ۷۳ تست پاس شد، ۱۵ تست integration پیش از اجرا skip شدند و چهار suite به‌علت دانلود MongoDB replica-set با `EACCES` در setup شکست خوردند. اجرای remote CI در دسترس نبود.
- `.dockerignore` اکنون فایل‌های `.env*` را از build context حذف می‌کند؛ Docker builder فقط از یک JWT placeholder غیرتولیدی استفاده می‌کند. مسیر آپلود web در Dockerfile با مالک non-root ساخته و در Compose روی volume خصوصی mount می‌شود؛ هیچ Docker image یا volume در این محیط اجرا/تأیید نشد.
- وضعیت production: **NOT READY / PARTIAL**. سهمیه‌ها و ثبت‌نام هنوز بدون اجرای MongoDB واقعی تأیید نشده‌اند؛ ذخیره‌سازی/بازیابی فایل، Redis توزیع‌شده، پوشش کامل امنیت و مالی، worker، accessibility و جریان‌های کامل مرورگر نیازمند کار و شواهد بیشترند.
## پیگیری نهایی ـ 2026-09-27

- اصلاح پیکربندی test replica set: mapping پورت Compose و URIهای CI روی `27017` قرار گرفتند تا با member host ثبت‌شده (`localhost:27017`) هم‌خوان باشند. Docker در این محیط نصب نیست و CI از راه دور اجرا نشد؛ بنابراین این اصلاح هنوز runtime-verified نیست.
- اجرای مجدد: `npm run lint`, `npm run typecheck`, `npm run test:unit` (۱۰ فایل/۲۴ تست), `npm run test:security` (۱۱ فایل/۴۹ تست) و `npm run build` (۵۵ route) همگی exit code صفر دادند.
- `npm run test:integration` با exit code ۱ متوقف شد: دانلود MongoDB 7.0.24 از `fastdl.mongodb.org` با `EACCES` رد شد؛ هر ۱۵ تست DB پیش از اجرا skip شدند.
- `npm test` با exit code ۱: ۲۱ فایل موفق، ۴ suite integration ناموفق در setup، ۷۳ تست پاس و ۱۵ تست DB skip شدند. این شکست، خطای assertion برنامه نیست؛ MongoDB واقعی اجرا نشد.
- وضعیت این checkpoint: **NOT READY / PARTIAL**؛ نتیجهٔ transaction، quota concurrency، tenant isolation و payment rollback تا اجرای واقعی MongoDB نامشخص است.

## اصلاح CSP و آزمون مرورگر ـ 2026-09-27

- E2E مرورگر یک نقص واقعی را آشکار کرد: CSP قبلی bootstrap scriptهای Next را مسدود می‌کرد و فرم ثبت‌نام بدون hydration به submit عادی می‌افتاد. `lib/security.ts` و `middleware.ts` اکنون nonce یکتای درخواست را به CSP و درخواست داخلی Next می‌رسانند؛ `unsafe-eval` فقط در محیط development افزوده می‌شود و در production نیست.
- برای nonce دار کردن bootstrap scriptها، صفحه‌ها از حالت static خارج و با `force-dynamic` رندر می‌شوند. این اصلاح در production standalone بررسی شد؛ هزینهٔ احتمالی افزایش بار SSR باید در استقرار مانیتور شود.
- `tests/security/security-middleware.test.ts` nonce forwarding و نبودن unsafe-inline/eval را در test policy می‌سنجد. `tests/e2e/public-and-access.spec.ts` nonce header/script را بررسی می‌کند، mismatch رمز را بدون قرار گرفتن ایمیل/تلفن/رمز در URL می‌آزماید و overflow صفحه ثبت‌نام را در 1440/1024/768/390px می‌سنجد.
- نتایج تازه: lint، typecheck، unit (۲۴)، security (۵۰)، build و production E2E (۳ تست) پاس شدند. `npm test`: ۷۴ تست پاس، ۱۵ تست DB اجرا‌نشده؛ ۴ suite integration به‌دلیل `EACCES` هنگام دانلود MongoDB شکست setup خوردند.
- این اصلاحات اثبات‌کنندهٔ flow کامل ورود/کلینیک یا آمادگی production نیستند؛ وضعیت کلی همچنان **NOT READY / PARTIAL** است.

## اصلاح انتساب actor در audit ـ 2026-09-27

- رویداد ورود ناموفق برای ایمیلی که حسابی ندارد دیگر ObjectId تصادفی را به‌عنوان کاربر ثبت نمی‌کند. `actorUserId` اختیاری شد و `actorType` صریح (از جمله `ANONYMOUS`) ثبت می‌شود؛ برای actorهای دارای حساب مقدار واقعی User حفظ می‌شود.
- دو unit test برای actor ناشناس/کاربر افزوده شد. آخرین unit run: ۱۱ فایل و ۲۶ تست پاس؛ security: ۱۱ فایل و ۵۰ تست؛ lint، typecheck و build نیز exit code صفر دارند.
- آخرین `npm test`: ۷۶ تست پاس، ۱۵ تست DB اجرا‌نشده، ۲۲ فایل موفق و چهار suite integration به‌علت `EACCES` در دریافت MongoDB پیش از اجرا شکست setup خوردند. Production E2E قبلی ۳/۳ پاس شد؛ تغییر audit خارج از مسیرهای آن تست بود.
- وضعیت کلی همچنان **NOT READY / PARTIAL**؛ tenant isolation، concurrency، finance و quota هنوز به اجرای واقعی MongoDB نیاز دارند.

## اتمیک‌سازی فاکتور ـ 2026-09-27

- ساخت invoice، بررسی tenant/patient/appointment، افزودن invoice به subscription با `$addToSet` و ثبت audit اکنون در یک تراکنش MongoDB انجام می‌شود. subscription ناموجود یا متعلق به tenant دیگر باید کل ساخت فاکتور و audit را rollback کند.
- `tests/integration/invoices.test.ts` دو آزمون واقعی برای commit association/audit و rollback دسترسی cross-tenant افزوده است. آزمون‌ها mock نیستند، اما در این محیط اجرا نشدند.
- پس از این تغییر: lint، typecheck، unit (۲۶)، security (۵۰)، build و production E2E (۳/۳) پاس شدند. `npm test`: ۷۶ تست پاس، ۱۷ تست DB skip و ۵ suite integration پیش از اجرا به‌علت MongoDB binary download `EACCES` شکست setup خوردند.
- وضعیت مالی و کلی production همچنان **NOT VERIFIED / NOT READY** تا اجرای واقعی MongoDB، نه صرفاً به‌دلیل وجود تست‌ها.
