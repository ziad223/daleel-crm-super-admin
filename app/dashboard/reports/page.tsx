"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Download,
  Printer,
  RefreshCw,
  AlertCircle,
  Coins,
  Building2,
  ShieldCheck,
  LifeBuoy,
  Clock,
  ChevronDown,
  TrendingUp,
  Layers,
  CalendarClock,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatProviderError, providerGet } from "@/lib/provider-api";
import { formatDate, formatDateTime, formatMoney, type PlatformBrandIdentity } from "@/lib/format";

type CurrencyBucket = {
  currency_code: string;
  paid_mrr: string;
  paid_arr: string;
  billed_in_period: string;
  collected_in_period: string;
  outstanding_invoices_total: string;
};

type ProviderReportPayload = {
  period: {
    date_from: string;
    date_to: string;
    generated_at: string;
  };
  currencies?: string[];
  selected_currency?: string;
  is_multi_currency?: boolean;
  default_currency_code?: string;
  by_currency?: Record<string, CurrencyBucket>;
  kpis: {
    paid_mrr: string;
    paid_arr: string;
    billed_in_period: string;
    collected_in_period: string;
    outstanding_invoices_total: string;
    active_paid_companies: number;
    trial_companies: number;
    grace_companies: number;
    demo_sandboxes: number;
    new_companies_in_period: number;
    currency_code: string | null;
  };
  monthly_billing: Array<{
    month: string;
    currency_code?: string | null;
    billed_total: string;
    collected_total: string;
    by_currency?: Record<string, { billed_total: string; collected_total: string }>;
    new_paid_tenants: number;
  }>;
  plan_distribution: Array<{
    plan_id: string;
    code: string;
    name: string;
    currency_code?: string;
    active_tenants: number;
    mrr_contribution: string;
    share_percent: number;
  }>;
  subscription_health: {
    by_status: Record<string, number>;
    expiring_7d: number;
    expiring_30d: number;
  };
  support_sla: {
    total_in_period: number;
    open_count: number;
    in_progress_count: number;
    waiting_customer_count: number;
    resolved_count: number;
    closed_count: number;
    urgent_open_count: number;
    avg_first_response_hours: number;
    avg_resolution_hours: number;
    by_category: Array<{
      category: string;
      total: number;
      open: number;
      resolved: number;
    }>;
  };
};

type DatePreset = "7d" | "30d" | "90d" | "ytd" | "custom";
type ProviderExportDataset = "revenue" | "plans" | "subscriptions" | "support_sla";

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function presetRange(preset: Exclude<DatePreset, "custom">): { from: string; to: string } {
  const now = new Date();
  const to = toIsoDate(now);
  if (preset === "ytd") {
    return { from: `${now.getUTCFullYear()}-01-01`, to };
  }
  const days = preset === "7d" ? 6 : preset === "90d" ? 89 : 29;
  return { from: toIsoDate(new Date(now.getTime() - days * 86_400_000)), to };
}

function fmtMoney(val: string | number, currency: string, locale: string): string {
  return formatMoney(val, currency, locale);
}

export default function SuperAdminReportsPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const initial = useMemo(() => presetRange("30d"), []);
  const [preset, setPreset] = useState<DatePreset>("30d");
  const [dateFrom, setDateFrom] = useState(initial.from);
  const [dateTo, setDateTo] = useState(initial.to);
  const [selectedCurrency, setSelectedCurrency] = useState<string>("ALL");

  const [data, setData] = useState<ProviderReportPayload | null>(null);
  const [brand, setBrand] = useState<PlatformBrandIdentity>({
    brand_name_ar: "نضيد CRM",
    brand_name_en: "Nadheed CRM",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState<ProviderExportDataset | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (opts?: { from?: string; to?: string; currency?: string; refresh?: boolean }) => {
      const f = opts?.from ?? dateFrom;
      const to = opts?.to ?? dateTo;
      const curr = opts?.currency ?? selectedCurrency;
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams({ date_from: f, date_to: to });
        if (curr && curr !== "ALL") qs.set("currency", curr);
        if (opts?.refresh) qs.set("refresh", "1");

        const [res, cmsRes] = await Promise.all([
          providerGet<{ data: ProviderReportPayload }>(
            `/api/v1/provider/reports/overview?${qs.toString()}`,
          ),
          providerGet<{ data: { cms?: { brand?: Partial<PlatformBrandIdentity> } } }>("/api/v1/super/marketing/cms").catch(() => null),
        ]);
        setData(res.data);
        const b = cmsRes?.data?.cms?.brand;
        if (b?.brand_name_ar || b?.brand_name_en) {
          setBrand({
            brand_name_ar: b.brand_name_ar || "نضيد CRM",
            brand_name_en: b.brand_name_en || "Nadheed CRM",
          });
        }
      } catch (caught) {
        setError(
          formatProviderError(caught, locale, {
            ar: "تعذر تحميل تقارير إيرادات المنصة وصحة الاشتراكات.",
            en: "Unable to load SaaS executive reports.",
          }),
        );
      } finally {
        setLoading(false);
      }
    },
    [dateFrom, dateTo, selectedCurrency, locale],
  );

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function applyPreset(next: Exclude<DatePreset, "custom">) {
    const range = presetRange(next);
    setPreset(next);
    setDateFrom(range.from);
    setDateTo(range.to);
    void load({ from: range.from, to: range.to });
  }

  function applyCurrencyFilter(nextCurrency: string) {
    setSelectedCurrency(nextCurrency);
    void load({ currency: nextCurrency });
  }

  async function handleExport(dataset: ProviderExportDataset) {
    setExportMenuOpen(false);
    setExporting(dataset);
    setError("");
    try {
      const qs = new URLSearchParams({
        dataset,
        date_from: dateFrom,
        date_to: dateTo,
        locale: ar ? "ar" : "en",
      });
      if (selectedCurrency && selectedCurrency !== "ALL") {
        qs.set("currency", selectedCurrency);
      }
      const response = await fetch(`/api/v1/provider/reports/export?${qs.toString()}`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "text/csv,application/json" },
      });
      if (!response.ok) {
        throw new Error(t("تعذر تصدير ملف CSV.", "Unable to export CSV report."));
      }
      const blob = await response.blob();
      const cd = response.headers.get("content-disposition") || "";
      const nameMatch = cd.match(/filename="?([^"]+)"?/i);
      const filename = nameMatch?.[1] || `daleel-provider-${dataset}-${dateTo}.csv`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : t("تعذر تصدير التقرير.", "Unable to export report."),
      );
    } finally {
      setExporting(null);
    }
  }

  const defaultCurrency = data?.default_currency_code ?? "SAR";
  const isMultiCurrency = Boolean(data?.is_multi_currency && (data?.selected_currency ?? selectedCurrency) === "ALL");
  const currency = data?.kpis.currency_code ?? defaultCurrency;
  const availableCurrencies = useMemo(() => {
    const set = new Set<string>(data?.currencies ?? [defaultCurrency]);
    if (selectedCurrency !== "ALL") set.add(selectedCurrency);
    return Array.from(set).sort();
  }, [data?.currencies, defaultCurrency, selectedCurrency]);
  const byCurrencyBuckets = useMemo(
    () => (data?.by_currency ? Object.values(data.by_currency) : []),
    [data?.by_currency],
  );
  const brandTitle = ar ? brand.brand_name_ar : brand.brand_name_en;
  const maxBillingVal = useMemo(() => {
    const vals = (data?.monthly_billing ?? []).flatMap((m) => [
      Number.parseFloat(m.billed_total || "0"),
      Number.parseFloat(m.collected_total || "0"),
    ]);
    return Math.max(1, ...vals);
  }, [data?.monthly_billing]);

  const exportOptions: Array<{ key: ProviderExportDataset; ar: string; en: string }> = [
    { key: "revenue", ar: "الإيرادات الشهرية والتحصيل (CSV)", en: "Monthly Revenue (CSV)" },
    { key: "plans", ar: "توزيع الباقات ومساهمة MRR (CSV)", en: "Plan Distribution (CSV)" },
    { key: "subscriptions", ar: "سجل اشتراكات الشركات (CSV)", en: "Subscriptions Roster (CSV)" },
    { key: "support_sla", ar: "مؤشرات دعم المنصة SLA (CSV)", en: "Support Desk SLA (CSV)" },
  ];

  const categoryLabels: Record<string, [string, string]> = {
    TECHNICAL: ["تقني", "Technical"],
    BILLING: ["فوترة واشتراكات", "Billing"],
    FEATURE_REQUEST: ["طلب ميزة", "Feature Request"],
    ACCESS_ROLES: ["صلاحيات ودخول", "Access & Roles"],
    OTHER: ["أخرى", "Other"],
  };

  const renderMoneyMetric = (
    singleVal: string | number,
    getter: (b: CurrencyBucket) => string,
    chipTone: "blue" | "emerald" | "amber",
  ) => {
    if (!isMultiCurrency || byCurrencyBuckets.length <= 1) {
      const bucket = byCurrencyBuckets[0];
      const val = isMultiCurrency && bucket ? getter(bucket) : singleVal;
      const curr = isMultiCurrency && bucket ? bucket.currency_code : currency;
      return <span className="ltr-nums">{fmtMoney(val, curr, locale)}</span>;
    }
    const toneStyle =
      chipTone === "emerald"
        ? "border-emerald-100 bg-emerald-50/75 text-slate-900"
        : chipTone === "amber"
          ? "border-amber-100 bg-amber-50/75 text-slate-900"
          : "border-blue-100 bg-blue-50/75 text-slate-900";
    return (
      <div className="flex flex-col gap-1.5 pt-0.5">
        {byCurrencyBuckets.map((b) => (
          <span
            key={b.currency_code}
            className={`ltr-nums inline-flex w-fit max-w-full items-center rounded-lg border px-2 py-0.5 text-sm font-extrabold leading-snug ${toneStyle}`}
          >
            {fmtMoney(getter(b), b.currency_code, locale)}
          </span>
        ))}
      </div>
    );
  };

  const renderMoneySubtitle = (
    prefix: string,
    singleVal: string | number,
    getter: (b: CurrencyBucket) => string,
  ) => {
    if (!isMultiCurrency || byCurrencyBuckets.length <= 1) {
      const bucket = byCurrencyBuckets[0];
      const val = isMultiCurrency && bucket ? getter(bucket) : singleVal;
      const curr = isMultiCurrency && bucket ? bucket.currency_code : currency;
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-slate-500">{prefix}</span>
          <span className="ltr-nums font-semibold text-slate-700">
            {fmtMoney(val, curr, locale)}
          </span>
        </span>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <span className="font-semibold text-slate-500">{prefix}</span>
        {byCurrencyBuckets.map((b) => (
          <span
            key={b.currency_code}
            className="ltr-nums inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700"
          >
            {fmtMoney(getter(b), b.currency_code, locale)}
          </span>
        ))}
      </div>
    );
  };

  return (
    <section className="space-y-6" id="provider-executive-report">
      <style>{`
        .print-only { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body * { visibility: hidden; }
          #provider-executive-report, #provider-executive-report * { visibility: visible; }
          #provider-executive-report { position: absolute; inset: 0; width: 100%; background: #ffffff; }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .print-card { break-inside: avoid; page-break-inside: avoid; box-shadow: none !important; border-color: #cbd5e1 !important; }
        }
      `}</style>

      {/* Executive Print Header */}
      <div className="print-only rounded-2xl border border-slate-200 overflow-hidden mb-4">
        <div className="h-2.5 w-full bg-slate-900" />
        <div className="p-5 flex items-start justify-between gap-4">
          <div className="text-start">
            <h1 className="text-xl font-bold text-slate-900">
              {t(`${brandTitle} — التقرير التنفيذي للإدارة العليا`, `${brandTitle} — Super Admin SaaS Executive Report`)}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              {t(
                "تقرير مالي وتشغيلي خالٍ تمامًا من بيانات العملاء (Zero-PII) ومستثنى منه حسابات العرض التجريبية (Demo).",
                "Zero-PII control-plane report. Demo sandbox tenants are excluded from all paid MRR/ARR & billing totals.",
              )}
            </p>
          </div>
          <div className="text-end text-xs text-slate-600 space-y-1">
            <div>
              <span className="font-bold text-slate-800">{t("الفترة:", "Period:")}</span>{" "}
              <span dir="ltr" className="font-mono">
                {dateFrom} → {dateTo}
              </span>
            </div>
            <div>
              <span className="font-bold text-slate-800">{t("تاريخ الإنشاء:", "Generated:")}</span>{" "}
              <span className="ltr-nums font-mono">
                {data?.period.generated_at
                  ? formatDateTime(data.period.generated_at, locale)
                  : formatDate(new Date(), locale)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Screen Header */}
      <PageHeader
        className="no-print"
        icon={<BarChart3 className="h-5 w-5" />}
        title={
          ar ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span>التقارير التنفيذية للمنصة</span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-500">
                <bdi dir="ltr">SaaS Reports</bdi>
              </span>
            </span>
          ) : (
            "SaaS Executive Reports"
          )
        }
        badge={
          <StatusBadge
            variant="success"
            dot
            label={t("Zero-PII · استثناء حسابات Demo", "Zero-PII · Demo Excluded")}
          />
        }
        subtitle={t(
          "تحليل MRR/ARR، الفوترة والتحصيل الشهري، توزيع الباقات، رادار تجديد الاشتراكات، ومؤشرات جودة الدعم الفني SLA.",
          "Paid MRR/ARR, monthly subscription billing & collections, plan mix, renewal radar, and support desk SLA metrics.",
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => void load({ refresh: true })}
              className="btn-outline"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span>{t("تحديث", "Refresh")}</span>
            </button>

            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                disabled={!data || exporting !== null}
                onClick={() => setExportMenuOpen((v) => !v)}
                className="btn-outline"
              >
                <Download className="h-4 w-4" />
                <span>
                  {exporting
                    ? t("جارٍ التصدير…", "Exporting…")
                    : t("تصدير CSV", "Export CSV")}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </button>

              {exportMenuOpen && (
                <div className="absolute end-0 top-full mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl py-1.5 z-40">
                  {exportOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => void handleExport(opt.key)}
                      className="w-full px-4 py-2.5 text-start text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[var(--primary)] flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span>{ar ? opt.ar : opt.en}</span>
                      <Download className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!data}
              onClick={() => window.print()}
              className="btn-primary"
            >
              <Printer className="h-4 w-4" />
              <span>{t("طباعة / حفظ PDF", "Print / Save PDF")}</span>
            </button>
          </div>
        }
      />

      {/* Controls Bar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/90 p-1 w-fit">
          {(
            [
              ["7d", "آخر 7 أيام", "Last 7 Days"],
              ["30d", "آخر 30 يومًا", "Last 30 Days"],
              ["90d", "آخر 90 يومًا", "Last 90 Days"],
              ["ytd", "منذ بداية العام", "Year to Date"],
            ] as Array<[Exclude<DatePreset, "custom">, string, string]>
          ).map(([key, labelAr, labelEn]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                preset === key
                  ? "bg-[var(--primary)] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              {ar ? labelAr : labelEn}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="report-currency-filter"
              className="text-xs font-semibold text-slate-500 whitespace-nowrap"
            >
              {t("العملة:", "Currency:")}
            </label>
            <select
              id="report-currency-filter"
              value={selectedCurrency}
              onChange={(e) => applyCurrencyFilter(e.target.value)}
              className="input h-9 py-0 text-xs font-mono w-auto min-w-[170px]"
            >
              <option value="ALL">{t("جميع العملات (مفصولة)", "All Currencies (Separated)")}</option>
              {availableCurrencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor="report-date-from"
              className="text-xs font-semibold text-slate-500 whitespace-nowrap"
            >
              {t("من:", "From:")}
            </label>
            <input
              id="report-date-from"
              type="date"
              dir="ltr"
              value={dateFrom}
              onChange={(e) => {
                setPreset("custom");
                setDateFrom(e.target.value);
              }}
              className="input h-9 py-0 text-xs tabular-nums w-auto"
            />
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor="report-date-to"
              className="text-xs font-semibold text-slate-500 whitespace-nowrap"
            >
              {t("إلى:", "To:")}
            </label>
            <input
              id="report-date-to"
              type="date"
              dir="ltr"
              value={dateTo}
              onChange={(e) => {
                setPreset("custom");
                setDateTo(e.target.value);
              }}
              className="input h-9 py-0 text-xs tabular-nums w-auto"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="btn-primary h-9 px-4 text-xs"
          >
            {t("تطبيق", "Apply")}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="no-print flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="stat-card h-28 animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <>
          {/* Multi-Currency Separation Banner */}
          {isMultiCurrency && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/75 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-950">
              <div className="flex items-center gap-2.5">
                <Coins className="w-4 h-4 text-blue-700 shrink-0" />
                <span>
                  {t(
                    "تقرير متعدد العملات: يتم عرض المبالغ مفصولة لكل عملة دون جمع عملات مختلفة معًا. اختر عملة محددة لعرض إجمالياتها والرسوم البيانية بشكل منفرد.",
                    "Multi-Currency View: Monetary totals are displayed separately per currency (never summed across currencies). Pick a single currency to focus charts and totals.",
                  )}
                </span>
              </div>
              <div className="no-print flex flex-wrap items-center gap-1.5">
                {availableCurrencies.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => applyCurrencyFilter(c)}
                    className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-mono font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Financial & Tenant KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-4">
            <StatCard
              className="print-card"
              label={
                ar ? (
                  <>
                    الإيراد الشهري المتكرر{" "}
                    <bdi dir="ltr" className="font-semibold text-slate-400">
                      Paid MRR
                    </bdi>
                  </>
                ) : (
                  "Paid MRR"
                )
              }
              value={renderMoneyMetric(data.kpis.paid_mrr, (b) => b.paid_mrr, "blue")}
              tone="primary"
              icon={<TrendingUp className="h-5 w-5" />}
              subtitle={renderMoneySubtitle("ARR:", data.kpis.paid_arr, (b) => b.paid_arr)}
            />
            <StatCard
              className="print-card"
              label={t("فواتير الفترة المحصّلة", "Collected in Period")}
              value={renderMoneyMetric(
                data.kpis.collected_in_period,
                (b) => b.collected_in_period,
                "emerald",
              )}
              tone="emerald"
              icon={<Coins className="h-5 w-5" />}
              subtitle={renderMoneySubtitle(
                t("المفوتر:", "Billed:"),
                data.kpis.billed_in_period,
                (b) => b.billed_in_period,
              )}
            />
            <StatCard
              className="print-card"
              label={t("مستحقات اشتراكات مفتوحة", "Outstanding Receivables")}
              value={renderMoneyMetric(
                data.kpis.outstanding_invoices_total,
                (b) => b.outstanding_invoices_total,
                "amber",
              )}
              tone="amber"
              icon={<Coins className="h-5 w-5" />}
              subtitle={t("فواتير غير محصّلة (دون بيئات الديمو)", "Unpaid B2B invoices (excl. Demo)")}
            />
            <StatCard
              className="print-card"
              label={t("الشركات المدفوعة النشطة", "Active Paid Companies")}
              value={data.kpis.active_paid_companies}
              tone="blue"
              icon={<Building2 className="h-5 w-5" />}
              subtitle={`${t("تجريبي / سماح / ديمو:", "Trial / Grace / Demo:")} ${data.kpis.trial_companies} / ${data.kpis.grace_companies} / ${data.kpis.demo_sandboxes}`}
            />
          </div>

          {/* Monthly Subscription Billing & Collections Chart */}
          <div className="print-card bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-5 text-start">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t("الفوترة والتحصيل الشهري للاشتراكات", "Monthly Subscription Billing & Collections")}
                  {isMultiCurrency && (
                    <span className="ms-2 inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-mono text-blue-800">
                      {t(`الرسم يعرض ${defaultCurrency}`, `Chart slice: ${defaultCurrency}`)}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  {t(
                    "مقارنة الفواتير الصادرة والمبالغ المحصّلة شهريًا للشركات المدفوعة فقط.",
                    "Monthly B2B subscription invoicing vs. cash collected for paid tenants.",
                  )}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-blue-700 inline-block" />
                  {t("الفواتير الصادرة", "Billed")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block" />
                  {t("المحصّل", "Collected")}
                </span>
              </div>
            </div>

            {data.monthly_billing.length === 0 ? (
              <EmptyState title={t("لا توجد بيانات فوترة في الفترة", "No billing records in period")} />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-3 items-end pt-2">
                {data.monthly_billing.map((m) => {
                  const billed = Number.parseFloat(m.billed_total || "0");
                  const col = Number.parseFloat(m.collected_total || "0");
                  const bh = Math.max(4, Math.round((billed / maxBillingVal) * 140));
                  const ch = Math.max(4, Math.round((col / maxBillingVal) * 140));
                  const tooltipSummary =
                    isMultiCurrency && m.by_currency && Object.keys(m.by_currency).length > 0
                      ? Object.entries(m.by_currency)
                          .map(([c, v]) => `${fmtMoney(v.billed_total, c, locale)} / ${fmtMoney(v.collected_total, c, locale)}`)
                          .join(" | ")
                      : `${fmtMoney(billed, currency, locale)} / ${fmtMoney(col, currency, locale)}`;

                  return (
                    <div
                      key={m.month}
                      className="flex flex-col items-center gap-2 text-center"
                      title={`${m.month}: ${tooltipSummary} (${m.new_paid_tenants} new)`}
                    >
                      <div className="h-[148px] w-full flex items-end justify-center gap-1.5 border-b border-slate-100 pb-1">
                        <div className="w-4 rounded-t-md bg-blue-700" style={{ height: `${bh}px` }} />
                        <div className="w-4 rounded-t-md bg-emerald-500" style={{ height: `${ch}px` }} />
                      </div>
                      <span dir="ltr" className="text-[11px] font-mono font-bold text-slate-600">
                        {m.month}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Plan Mix + Subscription Health Radar */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Plan Mix */}
            <div className="print-card bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-4 text-start">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--primary)]" />
                <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-900">
                  <span>{t("توزيع الباقات ومساهمة الإيراد", "Plan Mix & MRR Contribution")}</span>
                  {ar && (
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">
                      <bdi dir="ltr">MRR</bdi>
                    </span>
                  )}
                </h2>
              </div>

              {data.plan_distribution.length === 0 ? (
                <EmptyState title={t("لا توجد باقات مسجلة", "No plans configured")} />
              ) : (
                <div className="space-y-3">
                  {data.plan_distribution.map((plan) => {
                    const planCurr = plan.currency_code || currency;
                    return (
                      <div
                        key={`${plan.plan_id}-${planCurr}`}
                        className="rounded-xl border border-slate-100 bg-slate-50/45 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-bold text-slate-900">{plan.name}</span>
                            <span className="font-mono text-[11px] uppercase text-slate-400">
                              <bdi dir="ltr">{plan.code}</bdi>
                            </span>
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-mono font-bold text-slate-700">
                              <bdi dir="ltr">{planCurr}</bdi>
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                            <StatusBadge
                              variant="info"
                              label={`${plan.active_tenants} ${t("شركة", "tenants")}`}
                            />
                            <span className="ltr-nums font-bold text-slate-900 min-w-[88px] text-end">
                              {fmtMoney(plan.mrr_contribution, planCurr, locale)}
                            </span>
                            <span className="ltr-nums text-slate-500 font-semibold w-11 text-end">
                              {plan.share_percent}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                            style={{ width: `${Math.max(plan.active_tenants > 0 ? 6 : 0, plan.share_percent)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Subscription Health & Renewal Radar */}
            <div className="print-card bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-4 text-start">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[var(--primary)]" />
                <h2 className="text-base font-bold text-slate-900">
                  {t("صحة الاشتراكات ورادار التجديد", "Subscription Health & Renewal Radar")}
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                  <p className="text-xs font-bold text-rose-700">
                    {t("تنتهي خلال 7 أيام", "Expiring in 7 Days")}
                  </p>
                  <p className="text-2xl font-extrabold text-rose-900 tabular-nums mt-1">
                    {data.subscription_health.expiring_7d}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-xs font-bold text-amber-800">
                    {t("تنتهي خلال 30 يومًا", "Expiring in 30 Days")}
                  </p>
                  <p className="text-2xl font-extrabold text-amber-900 tabular-nums mt-1">
                    {data.subscription_health.expiring_30d}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {Object.entries(data.subscription_health.by_status).map(([st, count]) => (
                  <div
                    key={st}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <StatusBadge status={st} dot />
                    <span className="font-bold text-sm text-slate-900 tabular-nums">{count}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  {t("شركات جديدة خلال الفترة (دون بيئات الديمو)", "New Paid Companies in Period")}
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {data.kpis.new_companies_in_period}
                </span>
              </div>
            </div>
          </div>

          {/* Support Desk SLA Section */}
          <div className="print-card bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-5 text-start">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <LifeBuoy className="w-5 h-5 text-[var(--primary)]" />
                <div>
                  <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-900">
                    <span>{t("مؤشرات جودة الدعم الفني", "Support Desk SLA Performance")}</span>
                    {ar && (
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">
                        <bdi dir="ltr">Support Desk SLA</bdi>
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t(
                      "متوسط زمن الاستجابة الأولى وزمن الحل وتوزيع التذاكر حسب التصنيف خلال الفترة.",
                      "Average first-response time, resolution time, and ticket distribution by category.",
                    )}
                  </p>
                </div>
              </div>
              {data.support_sla.urgent_open_count > 0 && (
                <StatusBadge
                  variant="danger"
                  dot
                  label={`${t("عاجل مفتوح:", "Urgent Open:")} ${data.support_sla.urgent_open_count}`}
                />
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold text-slate-500">
                  {t("إجمالي التذاكر بالفترة", "Tickets in Period")}
                </p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {data.support_sla.total_in_period}
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold text-slate-500">
                  {t("مفتوحة / قيد المعالجة", "Open / In Progress")}
                </p>
                <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
                  {data.support_sla.open_count + data.support_sla.in_progress_count}
                </p>
              </div>
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                <p className="text-xs font-semibold text-blue-700 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {t("متوسط أول رد", "Avg First Response")}
                </p>
                <p className="text-2xl font-bold text-blue-900 tabular-nums mt-1">
                  {data.support_sla.avg_first_response_hours} {t("ساعة", "hrs")}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {t("متوسط الحل", "Avg Resolution")}
                </p>
                <p className="text-2xl font-bold text-emerald-900 tabular-nums mt-1">
                  {data.support_sla.avg_resolution_hours} {t("ساعة", "hrs")}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t("التصنيف", "Category")}</th>
                    <th>{t("الإجمالي", "Total")}</th>
                    <th>{t("مفتوحة", "Open")}</th>
                    <th>{t("محلولة / مغلقة", "Resolved / Closed")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.support_sla.by_category.map((cat) => (
                    <tr key={cat.category}>
                      <td className="font-bold text-slate-900">
                        {(categoryLabels[cat.category] ?? [cat.category, cat.category])[ar ? 0 : 1]}
                      </td>
                      <td className="tabular-nums font-semibold">{cat.total}</td>
                      <td className="tabular-nums text-amber-700 font-semibold">{cat.open}</td>
                      <td className="tabular-nums text-emerald-700 font-semibold">{cat.resolved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Print Footer */}
          <div className="print-only mt-6 pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <span>{t(`${brandTitle} — تقرير تنفيذي سري لإدارة المنصة`, `${brandTitle} — Confidential Executive Report`)}</span>
            <span dir="ltr">Zero-PII Control Plane</span>
          </div>
        </>
      ) : null}
    </section>
  );
}
