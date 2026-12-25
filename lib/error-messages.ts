const genericMessage = "در انجام این عملیات مشکلی پیش آمد. لطفاً دوباره تلاش کنید.";

const messages: Record<string, string> = {
  PAYMENT_EXCEEDS_OUTSTANDING: "مبلغ پرداختی نمی‌تواند بیشتر از ماندهٔ بدهی باشد. لطفاً مبلغ واردشده را بررسی کنید.",
  PAYMENT_TOO_LOW: "مبلغ پرداختی معتبر نیست. لطفاً مبلغ را بررسی کنید.",
  INVALID_AMOUNT: "مبلغ واردشده صحیح نیست. لطفاً یک مبلغ معتبر وارد کنید.",
  NEGATIVE_AMOUNT: "مبلغ نمی‌تواند منفی باشد.",
  ZERO_AMOUNT: "لطفاً مبلغی بیشتر از صفر وارد کنید.",
  PAYMENT_ALREADY_EXISTS: "این پرداخت قبلاً ثبت شده است.",
  DUPLICATE_PAYMENT: "این پرداخت قبلاً ثبت شده است.",
  PAYMENT_ALREADY_PROCESSED: "این پرداخت قبلاً بررسی شده است.",
  PAYMENT_NOT_FOUND: "پرداخت موردنظر پیدا نشد.",
  PAYMENT_CONFIRMATION_FAILED: "تأیید پرداخت انجام نشد. لطفاً وضعیت آن را بررسی کنید.",
  PROVIDER_CONFIRMATION_REQUIRED: "تأیید این روش پرداخت باید از درگاه پرداخت انجام شود.",
  INVOICE_NOT_FOUND: "فاکتور موردنظر پیدا نشد.",
  INVOICE_ALREADY_PAID: "این فاکتور قبلاً تسویه شده است.",
  INVOICE_NOT_PAYABLE: "این فاکتور در حال حاضر قابل پرداخت نیست.",
  INTERVAL_INVALID: "بازهٔ زمانی واردشده معتبر نیست. لطفاً ساعت شروع و پایان را بررسی کنید.",
  INTERVAL_TOO_SHORT: "مدت زمان انتخاب‌شده کافی نیست.",
  INTERVAL_TOO_LONG: "مدت زمان انتخاب‌شده بیش از حد مجاز است.",
  INVALID_TIME: "ساعت واردشده معتبر نیست. لطفاً ساعت را بررسی کنید.",
  START_TIME_AFTER_END_TIME: "ساعت شروع نمی‌تواند بعد از ساعت پایان باشد.",
  TIME_CONFLICT: "این بازهٔ زمانی با نوبت دیگری تداخل دارد.",
  INVALID_DATE: "تاریخ واردشده صحیح نیست. لطفاً تاریخ را بررسی کنید.",
  INVALID_JALALI_DATE: "تاریخ واردشده صحیح نیست. لطفاً تاریخ را بررسی کنید.",
  DATE_IN_PAST: "تاریخ انتخاب‌شده نمی‌تواند در گذشته باشد.",
  DATE_RANGE_INVALID: "بازهٔ زمانی انتخاب‌شده معتبر نیست.",
  START_DATE_AFTER_END_DATE: "تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد.",
  END_DATE_BEFORE_START_DATE: "تاریخ پایان باید بعد از تاریخ شروع باشد.",
  INVALID_PAYLOAD: "اطلاعات واردشده معتبر نیست. لطفاً فیلدها را بررسی کنید.",
  INVALID_CREDENTIALS: "ایمیل، رمز عبور یا شناسهٔ کلینیک نادرست است.",
  WORKSPACE_ROLE_DISABLED: "ورود این نوع حساب در سامانه فعال نیست. لطفاً با مدیر مطب تماس بگیرید.",
  TENANT_EXISTS: "این شناسهٔ کلینیک قبلاً استفاده شده است.",
  INVALID_OR_EXPIRED_TOKEN: "کد بازنشانی نامعتبر یا منقضی شده است.",
  VALIDATION_ERROR: "برخی اطلاعات واردشده معتبر نیستند. لطفاً آن‌ها را بررسی کنید.",
  REQUIRED_FIELD: "لطفاً همهٔ فیلدهای الزامی را تکمیل کنید.",
  MISSING_NAME: "لطفاً نام را وارد کنید.",
  MISSING_PHONE: "لطفاً شماره تلفن را وارد کنید.",
  MISSING_DATE: "لطفاً تاریخ را وارد کنید.",
  MISSING_AMOUNT: "لطفاً مبلغ را وارد کنید.",
  MISSING_DESCRIPTION: "لطفاً شرح را وارد کنید.",
  INVALID_NAME: "نام واردشده صحیح نیست. لطفاً نام و نام خانوادگی را بررسی کنید.",
  INVALID_PHONE: "شمارهٔ تلفن همراه واردشده صحیح نیست.",
  INVALID_EMAIL: "ایمیل واردشده صحیح نیست.",
  EMAIL_ALREADY_EXISTS: "این ایمیل قبلاً ثبت شده است.",
  PHONE_ALREADY_EXISTS: "این شمارهٔ تلفن قبلاً ثبت شده است.",
  ACCOUNT_LOCKED: "به‌دلیل چند تلاش ناموفق، ورود موقتاً محدود شده است. کمی بعد دوباره تلاش کنید.",
  UNAUTHORIZED: "برای ادامه، دوباره وارد حساب کاربری خود شوید.",
  AUTHENTICATION_REQUIRED: "برای دسترسی به این بخش، ابتدا وارد حساب کاربری شوید.",
  SESSION_INVALIDATED: "نشست شما پایان یافته است. لطفاً دوباره وارد شوید.",
  FORBIDDEN: "شما اجازهٔ انجام این عملیات را ندارید.",
  ACCESS_DENIED: "شما اجازهٔ دسترسی به این بخش را ندارید.",
  CSRF_VALIDATION_FAILED: "درخواست امن نبود. صفحه را تازه‌سازی و دوباره تلاش کنید.",
  TENANT_CONTEXT_MISSING: "اطلاعات کلینیک در دسترس نیست. لطفاً دوباره وارد شوید.",
  TENANT_CONTEXT_MISMATCH: "دسترسی به این کلینیک امکان‌پذیر نیست.",
  TENANT_NOT_FOUND: "کلینیک موردنظر پیدا نشد.",
  PATIENT_NOT_FOUND: "بیمار موردنظر پیدا نشد.",
  PATIENT_ALREADY_EXISTS: "این بیمار قبلاً در سامانه ثبت شده است.",
  APPOINTMENT_NOT_FOUND: "نوبت موردنظر پیدا نشد.",
  APPOINTMENT_CONFLICT: "این زمان با نوبت دیگری تداخل دارد. زمان دیگری انتخاب کنید.",
  SLOT_UNAVAILABLE: "این زمان دیگر در دسترس نیست. زمان دیگری انتخاب کنید.",
  EMR_NOT_FOUND: "پروندهٔ پزشکی موردنظر پیدا نشد.",
  FILE_TOO_LARGE: "حجم فایل بیشتر از حد مجاز است.",
  INVALID_FILE_TYPE: "نوع فایل انتخاب‌شده مجاز نیست.",
  INVALID_FILE: "فایل انتخاب‌شده معتبر نیست.",
  UPLOAD_FAILED: "بارگذاری فایل انجام نشد. لطفاً دوباره تلاش کنید.",
  NETWORK_ERROR: "ارتباط با سرور برقرار نشد. لطفاً اتصال اینترنت را بررسی کنید.",
  TIMEOUT: "زمان درخواست به پایان رسید. لطفاً دوباره تلاش کنید.",
  INTERNAL_ERROR: "در پردازش درخواست مشکلی پیش آمد. لطفاً دوباره تلاش کنید.",
  INTERNAL_SERVER_ERROR: "در پردازش درخواست مشکلی پیش آمد. لطفاً دوباره تلاش کنید.",
  BAD_REQUEST: "اطلاعات درخواست معتبر نیست. لطفاً آن را بررسی کنید.",
  RATE_LIMIT_EXCEEDED: "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید."
};

const technicalPattern = /(?:\b(?:Error|Exception|Mongo|Redis|CastError|ValidationError|TypeError|ReferenceError|SyntaxError|ECONNREFUSED|ETIMEDOUT|EACCES)\b|\bat\s.+\(.+:\d+:\d+\)|https?:\/\/|\\(?:[\w .-]+\\)+)/i;
const persianPattern = /[\u0600-\u06FF]/;

function readErrorCode(value: unknown, depth = 0): string | undefined {
  if (depth > 3 || value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const direct = value.trim().toUpperCase();
    if (messages[direct]) return direct;
    const candidates = direct.match(/[A-Z][A-Z0-9_]{2,}/g) || [];
    return candidates.find((candidate) => messages[candidate]);
  }
  if (value instanceof Error) return readErrorCode(value.message, depth + 1);
  if (typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  for (const key of ["code", "error", "message", "name"]) {
    const code = readErrorCode(record[key], depth + 1);
    if (code) return code;
  }
  const issues = record.issues;
  if (Array.isArray(issues) && issues.length) {
    const first = issues[0] as { path?: unknown; code?: unknown };
    const field = Array.isArray(first.path) ? String(first.path[0] || "") : "";
    if (field === "name" || field === "firstName" || field === "lastName") return "INVALID_NAME";
    if (field === "phone") return "INVALID_PHONE";
    if (field === "date" || field === "birthDate") return "INVALID_DATE";
    if (field === "amount" || field === "price") return "INVALID_AMOUNT";
    return "VALIDATION_ERROR";
  }
  return undefined;
}

function readRawMessage(error: unknown, depth = 0): string {
  if (depth > 3) return "";
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (!error || typeof error !== "object") return "";
  const record = error as Record<string, unknown>;
  for (const value of [record.message, record.error, record.code]) {
    if (typeof value === "string") return value;
    if (value && typeof value === "object") {
      const nested = readRawMessage(value, depth + 1);
      if (nested) return nested;
    }
  }
  return "";
}

export function getUserFriendlyErrorMessage(error: unknown): string {
  const code = readErrorCode(error);
  if (code) return messages[code];

  const raw = readRawMessage(error);
  if (raw && persianPattern.test(raw) && !technicalPattern.test(raw)) return raw;
  if (/failed to fetch|network|fetch failed|offline|econn|timeout|timed out/i.test(raw)) return messages.NETWORK_ERROR;
  return genericMessage;
}

export const normalizeApiError = getUserFriendlyErrorMessage;
export { genericMessage as genericUserErrorMessage };
