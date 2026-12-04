export type FormatLocale = "ar" | "en" | string;

export type EnumDomain =
  | "ticket_category"
  | "ticket_priority"
  | "ticket_status"
  | "audit_outcome"
  | "inquiry_type"
  | "inquiry_status"
  | "billing_status"
  | "subscription_status"
  | "billing_cycle";

const ENUM_DICTIONARY: Record<EnumDomain, Record<string, { ar: string; en: string }>> = {
  ticket_category: {
    TECHNICAL: { ar: "مشكلة تقنية", en: "Technical Issue" },
    BILLING: { ar: "الاشتراك والفوترة", en: "Billing & Subscription" },
    GENERAL: { ar: "استفسار عام", en: "General Inquiry" },
    FEATURE_REQUEST: { ar: "طلب ميزة", en: "Feature Request" },
    ACCESS_ROLES: { ar: "الصلاحيات والحسابات", en: "Access & Roles" },
    ONBOARDING: { ar: "التهيئة والتشغيل", en: "Onboarding" },
    OTHER: { ar: "أخرى", en: "Other" },
  },
  ticket_priority: {
    URGENT: { ar: "عاجلة", en: "Urgent" },
    HIGH: { ar: "مرتفعة", en: "High" },
    MEDIUM: { ar: "متوسطة", en: "Medium" },
    LOW: { ar: "منخفضة", en: "Low" },
  },
  ticket_status: {
    OPEN: { ar: "مفتوحة", en: "Open" },
    IN_PROGRESS: { ar: "قيد المعالجة", en: "In Progress" },
    WAITING_CUSTOMER: { ar: "بانتظار رد الشركة", en: "Waiting Customer" },
    RESOLVED: { ar: "تم الحل", en: "Resolved" },
    CLOSED: { ar: "مغلقة", en: "Closed" },
  },
  audit_outcome: {
    SUCCESS: { ar: "ناجحة", en: "Success" },
    SUCCEEDED: { ar: "ناجحة", en: "Succeeded" },
    DENIED: { ar: "مرفوضة", en: "Denied" },
    FAILED: { ar: "فاشلة", en: "Failed" },
  },
  inquiry_type: {
    CONTACT: { ar: "استفسار تواصل", en: "Contact" },
    DEMO_REQUEST: { ar: "طلب تجربة (Demo)", en: "Demo Request" },
    PRICING: { ar: "استفسار باقات", en: "Pricing Inquiry" },
    PARTNERSHIP: { ar: "طلب شراكة", en: "Partnership" },
  },
  inquiry_status: {
    NEW: { ar: "جديد", en: "New" },
    CONTACTED: { ar: "تم التواصل", en: "Contacted" },
    QUALIFIED: { ar: "عميل مؤهل", en: "Qualified" },
    DEMO_CREATED: { ar: "تم إنشاء ديمو", en: "Demo Created" },
    QUOTED: { ar: "تم إرسال عرض سعر", en: "Quoted" },
    CLOSED: { ar: "مغلق", en: "Closed" },
    SPAM: { ar: "بريد مزعج", en: "Spam" },
  },
  billing_status: {
    DRAFT: { ar: "مسودة", en: "Draft" },
    SENT: { ar: "مرسل", en: "Sent" },
    ACCEPTED: { ar: "مقبول", en: "Accepted" },
    REJECTED: { ar: "مرفوض", en: "Rejected" },
    EXPIRED: { ar: "منتهي", en: "Expired" },
    CONVERTED: { ar: "محوّل لفاتورة", en: "Converted" },
    ISSUED: { ar: "صادرة", en: "Issued" },
    PARTIALLY_PAID: { ar: "مدفوعة جزئياً", en: "Partially Paid" },
    PAID: { ar: "مدفوعة", en: "Paid" },
    VOID: { ar: "ملغاة", en: "Void" },
    OVERDUE: { ar: "متأخرة", en: "Overdue" },
  },
  subscription_status: {
    ACTIVE: { ar: "نشط", en: "Active" },
    TRIAL: { ar: "تجريبي", en: "Trial" },
    GRACE: { ar: "فترة سماح", en: "Grace Period" },
    PAST_DUE: { ar: "مستحق السداد", en: "Past Due" },
    EXPIRED: { ar: "منتهي", en: "Expired" },
    SUSPENDED: { ar: "موقوف", en: "Suspended" },
    CANCELLED: { ar: "ملغي", en: "Cancelled" },
  },
  billing_cycle: {
    MONTHLY: { ar: "شهرياً", en: "Monthly" },
    ANNUAL: { ar: "سنوياً", en: "Annual" },
    YEARLY: { ar: "سنوياً", en: "Yearly" },
    CUSTOM: { ar: "مخصص", en: "Custom" },
  },
};

export type ProviderCurrencyCatalogItem = {
  code: string;
  name_ar: string;
  name_en: string;
  symbol_ar: string;
  symbol_en: string;
};

export type ProviderCurrencySettings = {
  default_currency_code: string;
  supported_currencies: string[];
  currency_catalog: ProviderCurrencyCatalogItem[];
  updated_at?: string | null;
};

export type PlatformBrandIdentity = {
  brand_name_ar: string;
  brand_name_en: string;
  brand_tagline_ar?: string;
  brand_tagline_en?: string;
};

export const DEFAULT_CURRENCY_CATALOG: ProviderCurrencyCatalogItem[] = [
  { code: "SAR", name_ar: "ريال سعودي", name_en: "Saudi Riyal", symbol_ar: "ر.س", symbol_en: "SAR" },
  { code: "USD", name_ar: "دولار أمريكي", name_en: "US Dollar", symbol_ar: "$", symbol_en: "USD" },
  { code: "EGP", name_ar: "جنيه مصري", name_en: "Egyptian Pound", symbol_ar: "ج.م", symbol_en: "EGP" },
  { code: "AED", name_ar: "درهم إماراتي", name_en: "UAE Dirham", symbol_ar: "د.إ", symbol_en: "AED" },
  { code: "EUR", name_ar: "يورو", name_en: "Euro", symbol_ar: "€", symbol_en: "EUR" },
  { code: "KWD", name_ar: "دينار كويتي", name_en: "Kuwaiti Dinar", symbol_ar: "د.ك", symbol_en: "KWD" },
  { code: "QAR", name_ar: "ريال قطري", name_en: "Qatari Riyal", symbol_ar: "ر.ق", symbol_en: "QAR" },
  { code: "OMR", name_ar: "ريال عماني", name_en: "Omani Rial", symbol_ar: "ر.ع", symbol_en: "OMR" },
  { code: "BHD", name_ar: "دينار بحريني", name_en: "Bahraini Dinar", symbol_ar: "د.ب", symbol_en: "BHD" },
  { code: "JOD", name_ar: "دينار أردني", name_en: "Jordanian Dinar", symbol_ar: "د.أ", symbol_en: "JOD" },
  { code: "GBP", name_ar: "جنيه إسترليني", name_en: "British Pound", symbol_ar: "£", symbol_en: "GBP" },
];

export const DEFAULT_SUPPORTED_CURRENCIES: string[] = DEFAULT_CURRENCY_CATALOG.map((c) => c.code);

export const BIDI_LRI = "\u2066";
export const BIDI_PDI = "\u2069";

const LATIN_NUMBER_LOCALE = "en-US";
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isolateLtr(value: string): string {
  return value ? `${BIDI_LRI}${value}${BIDI_PDI}` : value;
}

export function normalizeCurrencyCode(code: string | null | undefined, fallback = "SAR"): string {
  const clean = (code ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(clean) ? clean : fallback;
}

export function formatNumber(
  value: string | number | null | undefined,
  _locale: FormatLocale = "en",
  options?: Intl.NumberFormatOptions & { isolate?: boolean; fallback?: string },
): string {
  const { isolate = true, fallback = "—", ...intlOptions } = options ?? {};
  if (value === null || value === undefined || value === "") {
    return fallback;
  }
  const numeric = typeof value === "number" ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  const formatted = new Intl.NumberFormat(LATIN_NUMBER_LOCALE, {
    numberingSystem: "latn",
    ...intlOptions,
  }).format(numeric);
  return isolate ? isolateLtr(formatted) : formatted;
}

export function formatMoney(
  amount: string | number | null | undefined,
  currency: string | null | undefined = "SAR",
  _locale: FormatLocale = "en",
  options?: { trimZeroDecimals?: boolean; isolate?: boolean },
): string {
  const numeric = typeof amount === "number" ? amount : Number.parseFloat(String(amount ?? "0"));
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const trimZero = options?.trimZeroDecimals === true && Math.abs(safe % 1) < 1e-6;
  const formatted = new Intl.NumberFormat(LATIN_NUMBER_LOCALE, {
    numberingSystem: "latn",
    minimumFractionDigits: trimZero ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);

  const result =
    currency === null || currency === ""
      ? formatted
      : `${formatted} ${normalizeCurrencyCode(currency)}`;

  return options?.isolate === false ? result : isolateLtr(result);
}

export function formatMultiCurrency(
  entries: ReadonlyArray<{
    amount: string | number | null | undefined;
    currency: string | null | undefined;
  }>,
  locale: FormatLocale = "en",
  options?: {
    defaultCurrency?: string;
    trimZeroDecimals?: boolean;
    separator?: string;
    isolate?: boolean;
  },
): string {
  const separator = options?.separator ?? " · ";
  if (!entries || entries.length === 0) {
    return formatMoney(0, options?.defaultCurrency ?? "SAR", locale, {
      trimZeroDecimals: options?.trimZeroDecimals,
      isolate: options?.isolate,
    });
  }
  return entries
    .map((entry) =>
      formatMoney(entry.amount, entry.currency, locale, {
        trimZeroDecimals: options?.trimZeroDecimals,
        isolate: options?.isolate,
      }),
    )
    .join(separator);
}

function parseDateInput(value: Date | string | number | null | undefined): {
  date: Date | null;
  dateOnlyParts: [string, string, string] | null;
} {
  if (value === null || value === undefined || value === "") {
    return { date: null, dateOnlyParts: null };
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    const match = DATE_ONLY_PATTERN.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const localDate = new Date(year, month - 1, day);
      if (
        !Number.isNaN(localDate.getTime()) &&
        localDate.getFullYear() === year &&
        localDate.getMonth() === month - 1 &&
        localDate.getDate() === day
      ) {
        return { date: localDate, dateOnlyParts: [match[1], match[2], match[3]] };
      }
      return { date: null, dateOnlyParts: null };
    }
  }
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime())
    ? { date: null, dateOnlyParts: null }
    : { date: parsed, dateOnlyParts: null };
}

function extractDateParts(
  date: Date,
  includeTime: boolean,
  includeSeconds: boolean,
): Record<string, string> {
  const parts = new Intl.DateTimeFormat(LATIN_NUMBER_LOCALE, {
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(includeTime
      ? {
          hour: "2-digit",
          minute: "2-digit",
          ...(includeSeconds ? { second: "2-digit" } : {}),
          hourCycle: "h23" as const,
        }
      : {}),
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }
  return map;
}

export function formatDate(
  value: Date | string | number | null | undefined,
  locale: FormatLocale = "en",
  options?: Intl.DateTimeFormatOptions & { fallback?: string; isolate?: boolean },
): string {
  const { fallback = "—", isolate = true, ...intlOptions } = options ?? {};
  const { date, dateOnlyParts } = parseDateInput(value);
  if (!date) {
    return fallback;
  }

  const hasCustomOptions = Object.keys(intlOptions).length > 0;
  if (!hasCustomOptions) {
    if (dateOnlyParts) {
      const text = `${dateOnlyParts[0]}/${dateOnlyParts[1]}/${dateOnlyParts[2]}`;
      return isolate ? isolateLtr(text) : text;
    }
    const parts = extractDateParts(date, false, false);
    const text = `${parts.year}/${parts.month}/${parts.day}`;
    return isolate ? isolateLtr(text) : text;
  }

  const resolvedLocale =
    locale === "ar" ? "ar-EG-u-ca-gregory-nu-latn" : "en-US-u-ca-gregory-nu-latn";
  const formatted = new Intl.DateTimeFormat(resolvedLocale, {
    calendar: "gregory",
    numberingSystem: "latn",
    ...intlOptions,
  }).format(date);

  return isolate && locale !== "ar" ? isolateLtr(formatted) : formatted;
}

export function formatDateTime(
  value: Date | string | number | null | undefined,
  _locale: FormatLocale = "en",
  options?: { includeSeconds?: boolean; fallback?: string; isolate?: boolean },
): string {
  const { includeSeconds = false, fallback = "—", isolate = true } = options ?? {};
  const { date } = parseDateInput(value);
  if (!date) {
    return fallback;
  }
  const parts = extractDateParts(date, true, includeSeconds);
  const time = includeSeconds
    ? `${parts.hour}:${parts.minute}:${parts.second}`
    : `${parts.hour}:${parts.minute}`;
  const text = `${parts.year}/${parts.month}/${parts.day} ${time}`;
  return isolate ? isolateLtr(text) : text;
}

export function enumLabel(
  domain: EnumDomain,
  code: string | null | undefined,
  locale: FormatLocale,
  fallback?: string,
): string {
  const ar = locale === "ar";
  const key = (code ?? "").trim().toUpperCase();
  if (!key) {
    return fallback ?? (ar ? "غير محدد" : "Not set");
  }
  const entry = ENUM_DICTIONARY[domain]?.[key];
  if (entry) {
    return ar ? entry.ar : entry.en;
  }
  return fallback ?? code ?? "—";
}
