"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  Eye,
  CheckCircle2,
  TrendingUp,
  Send,
  FileCheck2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { CapabilityAction } from "@/components/auth/CapabilityGuard";
import { formatProviderError, providerGet, providerSend } from "@/lib/provider-api";
import {
  DEFAULT_SUPPORTED_CURRENCIES,
  enumLabel,
  formatDate,
  formatMoney,
  formatNumber,
  type ProviderCurrencySettings,
} from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";

type QuotationSummary = {
  id: string;
  quote_number: string;
  tenant_id: string | null;
  tenant_display_name: string | null;
  prospect_company_name: string;
  prospect_contact_name: string | null;
  prospect_email: string | null;
  status: string;
  plan_id: string | null;
  plan_name: string | null;
  billing_cycle: string;
  duration_days: number | null;
  currency_code: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  total_amount: string;
  valid_until: string | null;
  converted_invoice_id: string | null;
  created_at: string;
};

type QuotationsMeta = {
  total: number;
  default_currency_code?: string;
  summary?: {
    total: number;
    draft: number;
    sent: number;
    accepted: number;
    converted: number;
    active_pipeline_amount: string;
  };
  summary_by_currency?: Record<
    string,
    {
      currency_code: string;
      total: number;
      draft: number;
      sent: number;
      accepted: number;
      converted: number;
      active_pipeline_amount: string;
    }
  >;
};

type CompanyOption = {
  id: string;
  display_name: string;
  slug: string;
};

type PlanOption = {
  id: string;
  code: string;
  display_name: string;
  monthly_price?: string;
  yearly_price?: string;
  currency_code?: string;
  features?: Record<string, boolean>;
};

type LineDraft = {
  item_type: "PLAN" | "ADDON" | "FEATURE" | "CUSTOM";
  description: string;
  quantity: string;
  unit_price: string;
};

const FEATURE_KEYS: Array<{ key: string; ar: string; en: string }> = [
  { key: "branding", ar: "الهوية البصرية والختم", en: "White-Label Branding" },
  { key: "products_catalog", ar: "كتالوج المنتجات", en: "Products Catalog" },
  { key: "multi_pipeline", ar: "تعدد خطوط المبيعات", en: "Multi-Pipeline" },
  { key: "custom_fields", ar: "المصادر والوسوم", en: "Sources & Tags" },
  { key: "advanced_reports", ar: "التقارير المتقدمة", en: "Advanced Reports" },
  { key: "support_portal", ar: "بوابة الدعم الفني", en: "Support Portal" },
  { key: "priority_support", ar: "أولوية الدعم SLA", en: "Priority SLA" },
  { key: "api_access", ar: "الربط البرمجي API", en: "API Access" },
];

export default function ProviderQuotationsPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);
  const router = useRouter();

  const [items, setItems] = useState<QuotationSummary[]>([]);
  const [meta, setMeta] = useState<QuotationsMeta>({ total: 0 });
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [defaultCurrency, setDefaultCurrency] = useState("SAR");
  const [supportedCurrencies, setSupportedCurrencies] = useState<string[]>(DEFAULT_SUPPORTED_CURRENCIES);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);

  // Quote Builder State
  const [targetType, setTargetType] = useState<"COMPANY" | "PROSPECT">("COMPANY");
  const [tenantId, setTenantId] = useState("");
  const [prospectName, setProspectName] = useState("");
  const [prospectContact, setProspectContact] = useState("");
  const [prospectEmail, setProspectEmail] = useState("");
  const [planId, setPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY" | "CUSTOM">("YEARLY");
  const [durationDays, setDurationDays] = useState("365");
  const [currencyCode, setCurrencyCode] = useState("SAR");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxRatePercent, setTaxRatePercent] = useState("15");
  const [validUntil, setValidUntil] = useState("");
  const [quoteStatus, setQuoteStatus] = useState<"DRAFT" | "SENT">("SENT");
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [featureMap, setFeatureMap] = useState<Record<string, boolean>>({});
  const [limitUsers, setLimitUsers] = useState("");
  const [limitLeads, setLimitLeads] = useState("");
  const [limitCustomers, setLimitCustomers] = useState("");
  const [limitProducts, setLimitProducts] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([
    { item_type: "PLAN", description: "Annual Subscription License", quantity: "1", unit_price: "0" },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ per_page: "50" });
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter) params.set("status", statusFilter);

      const [quotesRes, compsRes, plansRes, currRes] = await Promise.all([
        providerGet<{ data: QuotationSummary[]; meta: QuotationsMeta }>(
          `/api/v1/provider/quotations?${params.toString()}`,
        ),
        providerGet<{ data: CompanyOption[] }>("/api/v1/super/companies?per_page=100").catch(() => ({
          data: [] as CompanyOption[],
        })),
        providerGet<{ data: PlanOption[] }>("/api/v1/provider/plans").catch(() => ({
          data: [] as PlanOption[],
        })),
        providerGet<{ data: ProviderCurrencySettings }>("/api/v1/super/settings/currency").catch(() => null),
      ]);

      setItems(quotesRes.data ?? []);
      setMeta(quotesRes.meta ?? { total: 0 });
      setCompanies(compsRes.data ?? []);
      setPlans(plansRes.data ?? []);
      const nextDefault =
        currRes?.data?.default_currency_code || quotesRes.meta?.default_currency_code || "SAR";
      setDefaultCurrency(nextDefault);
      if (Array.isArray(currRes?.data?.supported_currencies) && currRes.data.supported_currencies.length > 0) {
        setSupportedCurrencies(currRes.data.supported_currencies);
      }
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تحميل عروض الأسعار.",
          en: "Failed to load quotations.",
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, locale]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(timer);
  }, [load]);

  function openBuilder() {
    const firstPlan = plans[0];
    const firstCompany = companies[0];
    setTargetType(firstCompany ? "COMPANY" : "PROSPECT");
    setTenantId(firstCompany?.id ?? "");
    setProspectName(firstCompany?.display_name ?? "");
    setProspectContact("");
    setProspectEmail("");
    setPlanId(firstPlan?.id ?? "");
    setBillingCycle("YEARLY");
    setDurationDays("365");
    setCurrencyCode(firstPlan?.currency_code ?? defaultCurrency);
    setDiscountAmount("0");
    setTaxRatePercent("15");
    const next14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    setValidUntil(next14);
    setQuoteStatus("SENT");
    setNotes("");
    setTerms(
      ar
        ? "يسري هذا العرض لمدة 14 يومًا من تاريخ الإصدار، ويتم التفعيل الفوري للباقة والمزايا عند اعتماد الفاتورة."
        : "This commercial quotation is valid for 14 days from issue date. Plan entitlements activate immediately upon conversion.",
    );
    const initialFeat: Record<string, boolean> = {};
    for (const f of FEATURE_KEYS) {
      initialFeat[f.key] = firstPlan?.features?.[f.key] ?? true;
    }
    setFeatureMap(initialFeat);
    setLimitUsers("");
    setLimitLeads("");
    setLimitCustomers("");
    setLimitProducts("");
    const unitPrice = firstPlan?.yearly_price ?? "0";
    setLines([
      {
        item_type: "PLAN",
        description: firstPlan
          ? `${firstPlan.display_name} — ${ar ? "اشتراك سنوي" : "Yearly Subscription"}`
          : ar
            ? "اشتراك المنصة السنوي"
            : "Platform Subscription",
        quantity: "1",
        unit_price: String(unitPrice),
      },
    ]);
    setIsBuilderOpen(true);
  }

  function onSelectPlan(nextPlanId: string, cycle = billingCycle) {
    setPlanId(nextPlanId);
    const found = plans.find((p) => p.id === nextPlanId);
    if (!found) return;
    if (found.currency_code) setCurrencyCode(found.currency_code);
    if (found.features) {
      setFeatureMap({ ...found.features });
    }
    const price = cycle === "YEARLY" ? found.yearly_price ?? "0" : found.monthly_price ?? "0";
    setLines((prev) => {
      const copy = [...prev];
      if (copy[0] && copy[0].item_type === "PLAN") {
        copy[0] = {
          ...copy[0],
          description: `${found.display_name} (${cycle})`,
          unit_price: String(price),
        };
      }
      return copy;
    });
  }

  const totals = useMemo(() => {
    const subtotal = lines.reduce((acc, l) => {
      const q = Math.max(0, Number.parseFloat(l.quantity || "0") || 0);
      const u = Math.max(0, Number.parseFloat(l.unit_price || "0") || 0);
      return acc + q * u;
    }, 0);
    const disc = Math.min(subtotal, Math.max(0, Number.parseFloat(discountAmount || "0") || 0));
    const rate = Math.min(100, Math.max(0, Number.parseFloat(taxRatePercent || "0") || 0));
    const taxable = Math.max(0, subtotal - disc);
    const tax = taxable * (rate / 100);
    const grand = taxable + tax;
    return { subtotal, disc, tax, grand };
  }, [lines, discountAmount, taxRatePercent]);

  async function submitQuotation(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const selectedCompany = companies.find((c) => c.id === tenantId);
      const customLimits: Record<string, number> = {};
      if (limitUsers.trim() !== "") customLimits.max_users = Number.parseInt(limitUsers, 10);
      if (limitLeads.trim() !== "") customLimits.max_leads_per_month = Number.parseInt(limitLeads, 10);
      if (limitCustomers.trim() !== "") customLimits.max_customers = Number.parseInt(limitCustomers, 10);
      if (limitProducts.trim() !== "") customLimits.max_products = Number.parseInt(limitProducts, 10);

      const res = await providerSend<{ data: { id: string } }>("/api/v1/provider/quotations", "POST", {
        tenant_id: targetType === "COMPANY" && tenantId ? tenantId : null,
        prospect_company_name:
          targetType === "COMPANY" && selectedCompany
            ? selectedCompany.display_name
            : prospectName.trim(),
        prospect_contact_name: prospectContact.trim() || null,
        prospect_email: prospectEmail.trim() || null,
        status: quoteStatus,
        plan_id: planId || null,
        billing_cycle: billingCycle,
        duration_days: durationDays ? Number.parseInt(durationDays, 10) : null,
        included_features: featureMap,
        custom_limits: customLimits,
        currency_code: currencyCode,
        discount_amount: Number.parseFloat(discountAmount || "0") || 0,
        tax_rate_percent: Number.parseFloat(taxRatePercent || "0") || 0,
        valid_until: validUntil || null,
        notes: notes.trim() || null,
        terms: terms.trim() || null,
        items: lines.map((l) => ({
          item_type: l.item_type,
          description: l.description.trim(),
          quantity: Number.parseFloat(l.quantity || "1") || 1,
          unit_price: Number.parseFloat(l.unit_price || "0") || 0,
        })),
      });

      toast.success(t("تم إنشاء عرض السعر بنجاح.", "B2B quotation created successfully."));
      setIsBuilderOpen(false);
      router.push(`/dashboard/billing/quotations/${res.data.id}`);
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر حفظ عرض السعر.",
          en: "Failed to create quotation.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  const summary = meta.summary ?? {
    total: items.length,
    draft: 0,
    sent: 0,
    accepted: 0,
    converted: 0,
    active_pipeline_amount: "0.00",
  };

  const currencyOptions = Array.from(
    new Set([...supportedCurrencies, ...(currencyCode ? [currencyCode] : [])]),
  );

  const summaryByCurrencyEntries = meta.summary_by_currency
    ? Object.values(meta.summary_by_currency)
    : [];
  const activePipelineBuckets = summaryByCurrencyEntries.filter(
    (entry) =>
      Number.parseFloat(entry.active_pipeline_amount) > 0 || summaryByCurrencyEntries.length === 1,
  );
  const activePipelineDisplay =
    activePipelineBuckets.length > 1 ? (
      <div className="flex flex-col gap-1.5 pt-0.5">
        {activePipelineBuckets.map((entry) => (
          <span
            key={entry.currency_code}
            className="ltr-nums inline-flex w-fit max-w-full items-center rounded-lg border border-amber-100 bg-amber-50/75 px-2 py-0.5 text-sm font-extrabold text-slate-900 leading-snug"
          >
            {formatMoney(entry.active_pipeline_amount, entry.currency_code, locale)}
          </span>
        ))}
      </div>
    ) : activePipelineBuckets.length === 1 ? (
      <span className="ltr-nums">
        {formatMoney(
          activePipelineBuckets[0].active_pipeline_amount,
          activePipelineBuckets[0].currency_code,
          locale,
        )}
      </span>
    ) : (
      <span className="ltr-nums">
        {formatMoney(
          summaryByCurrencyEntries.length > 0 ? 0 : summary.active_pipeline_amount,
          defaultCurrency,
          locale,
        )}
      </span>
    );

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<FileText className="w-5 h-5" />}
        title={
          ar ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span>عروض أسعار اشتراكات الشركات</span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-500">
                <bdi dir="ltr">B2B</bdi>
              </span>
            </span>
          ) : (
            "Provider B2B Commercial Quotations"
          )
        }
        subtitle={t(
          "إصدار عروض أسعار رسمية مخصصة للشركات والعملاء المحتملين مع تحديد الباقة والمزايا والحدود والتحويل الفوري إلى فاتورة وتفعيل الاشتراك.",
          "Build custom B2B SaaS offers for companies and prospects with tailored plan entitlements, line items, and one-click invoice conversion.",
        )}
        actions={
          <>
            <button type="button" onClick={() => void load()} disabled={loading} className="btn-outline">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>{t("تحديث", "Refresh")}</span>
            </button>
            <CapabilityAction requiredCapabilities={["billing.manage", "company.subscription.manage", "plans.manage"]}><button type="button" onClick={openBuilder} className="btn-primary">
              <Plus className="w-4 h-4" />
              <span>{t("إنشاء عرض سعر جديد", "New B2B Quotation")}</span>
            </button></CapabilityAction>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-4">
        <StatCard
          label={t("إجمالي العروض", "Total Quotations")}
          value={formatNumber(summary.total, locale, { isolate: false })}
          tone="primary"
          icon={<FileText className="w-5 h-5" />}
        />
        <StatCard
          label={t("عروض مرسلة / قيد المراجعة", "Sent & Active")}
          value={formatNumber(summary.sent + summary.accepted, locale, { isolate: false })}
          tone="blue"
          icon={<Send className="w-5 h-5" />}
        />
        <StatCard
          label={t("محولة إلى فواتير", "Converted to Invoices")}
          value={formatNumber(summary.converted, locale, { isolate: false })}
          tone="emerald"
          icon={<FileCheck2 className="w-5 h-5" />}
        />
        <StatCard
          label={t("قيمة العروض النشطة", "Active Offer Pipeline")}
          value={activePipelineDisplay}
          tone="amber"
          icon={<TrendingUp className="w-5 h-5" />}
        />
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("بحث برقم العرض أو اسم الشركة أو البريد...", "Search quote number, company, or email...")}
            className="input ps-10"
          />
        </div>
        <select
          aria-label={t("تصفية حسب حالة العرض", "Filter by quotation status")}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input sm:w-52"
        >
          <option value="">{t("جميع الحالات", "All Statuses")}</option>
          {(["DRAFT", "SENT", "ACCEPTED", "CONVERTED", "REJECTED", "EXPIRED"] as const).map((code) => (
            <option key={code} value={code}>
              {enumLabel("billing_status", code, locale)}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {items.length === 0 && !loading ? (
          <EmptyState
            isSearch={Boolean(search || statusFilter)}
            searchQuery={search}
            title={t("لا توجد عروض أسعار بعد", "No B2B quotations yet")}
            description={t(
              "ابدأ بإنشاء عرض سعر مخصص لشركة مسجلة أو عميل محتمل جديد.",
              "Create your first commercial SaaS quotation for an existing company or new prospect.",
            )}
            action={
              <CapabilityAction requiredCapabilities={["billing.manage", "company.subscription.manage", "plans.manage"]}><button type="button" onClick={openBuilder} className="btn-primary">
                <Plus className="w-4 h-4" />
                <span>{t("إنشاء عرض سعر", "Create Quotation")}</span>
              </button></CapabilityAction>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("رقم العرض", "Quote #")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الشركة / العميل", "Company / Prospect")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الباقة والدورة", "Plan & Cycle")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الإجمالي", "Total")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الصلاحية", "Valid Until")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الحالة", "Status")}</th>
                  <th className="px-5 py-3.5 text-end whitespace-nowrap">{t("عرض", "View")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                      <bdi dir="ltr">{q.quote_number}</bdi>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {q.tenant_display_name || q.prospect_company_name}
                      </div>
                      {q.prospect_email && (
                        <div className="text-xs text-slate-500 font-mono">
                          <bdi dir="ltr">{q.prospect_email}</bdi>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-800">
                        {q.plan_name ?? t("مخصص", "Custom")}
                      </div>
                      <div className="text-xs text-slate-500">
                        {enumLabel("billing_cycle", q.billing_cycle, locale)}
                        {q.duration_days
                          ? ` · ${formatNumber(q.duration_days, locale, { isolate: false })} ${t("يوم", "d")}`
                          : ""}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="ltr-nums font-mono font-bold text-slate-900">
                        {formatMoney(q.total_amount, q.currency_code, locale)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {q.valid_until ? (
                        <span className="ltr-nums font-mono">{formatDate(q.valid_until, locale)}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={q.status} dot />
                    </td>
                    <td className="px-5 py-3.5 text-end whitespace-nowrap">
                      <Link
                        href={`/dashboard/billing/quotations/${q.id}`}
                        className="btn-outline btn-sm inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t("التفاصيل والطباعة", "View & Print")}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quote Builder Modal */}
      <Modal
        isOpen={isBuilderOpen}
        onClose={() => !busy && setIsBuilderOpen(false)}
        title={t("مُنشئ عروض أسعار الشركات (B2B Offer Builder)", "B2B Commercial Quotation Builder")}
        maxWidth="4xl"
      >
        <form onSubmit={(e) => void submitQuotation(e)} className="space-y-5">
          {/* Target Type Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTargetType("COMPANY")}
              className={`rounded-xl px-4 py-2 text-xs font-bold border transition-all cursor-pointer ${
                targetType === "COMPANY"
                  ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {t("شركة مسجلة بالمنصة", "Existing Registered Company")}
            </button>
            <button
              type="button"
              onClick={() => setTargetType("PROSPECT")}
              className={`rounded-xl px-4 py-2 text-xs font-bold border transition-all cursor-pointer ${
                targetType === "PROSPECT"
                  ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {t("عميل محتمل جديد (Prospect)", "New Prospect Company")}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {targetType === "COMPANY" ? (
              <FormField label={t("اختر الشركة", "Target Company")} htmlFor="qb-company" required>
                <select
                  id="qb-company"
                  required
                  className="input"
                  value={tenantId}
                  onChange={(e) => {
                    setTenantId(e.target.value);
                    const c = companies.find((x) => x.id === e.target.value);
                    if (c) setProspectName(c.display_name);
                  }}
                >
                  <option value="">{t("— اختر شركة —", "— Select company —")}</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.display_name} ({c.slug})
                    </option>
                  ))}
                </select>
              </FormField>
            ) : (
              <FormField label={t("اسم الشركة المحتملة", "Prospect Company Name")} htmlFor="qb-prospect" required>
                <input
                  id="qb-prospect"
                  required
                  className="input"
                  value={prospectName}
                  onChange={(e) => setProspectName(e.target.value)}
                />
              </FormField>
            )}

            <FormField label={t("اسم المسؤول", "Contact Person")} htmlFor="qb-contact">
              <input
                id="qb-contact"
                className="input"
                value={prospectContact}
                onChange={(e) => setProspectContact(e.target.value)}
              />
            </FormField>

            <FormField label={t("البريد الإلكتروني", "Contact Email")} htmlFor="qb-email">
              <input
                id="qb-email"
                type="email"
                dir="ltr"
                className="input"
                value={prospectEmail}
                onChange={(e) => setProspectEmail(e.target.value)}
              />
            </FormField>
          </div>

          {/* Plan + Duration + Status */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <FormField label={t("الباقة الأساسية", "Base Plan")} htmlFor="qb-plan">
              <select
                id="qb-plan"
                className="input bg-white"
                value={planId}
                onChange={(e) => onSelectPlan(e.target.value)}
              >
                <option value="">{t("بدون باقة محددة", "Custom / No Base Plan")}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name} ({p.code})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={t("دورة الفوترة", "Billing Cycle")} htmlFor="qb-cycle">
              <select
                id="qb-cycle"
                className="input bg-white"
                value={billingCycle}
                onChange={(e) => {
                  const cyc = e.target.value as "MONTHLY" | "YEARLY" | "CUSTOM";
                  setBillingCycle(cyc);
                  setDurationDays(cyc === "YEARLY" ? "365" : cyc === "MONTHLY" ? "30" : durationDays);
                  if (planId) onSelectPlan(planId, cyc);
                }}
              >
                <option value="MONTHLY">{t("شهري", "Monthly")}</option>
                <option value="YEARLY">{t("سنوي", "Yearly")}</option>
                <option value="CUSTOM">{t("مخصص", "Custom")}</option>
              </select>
            </FormField>

            <FormField label={t("المدة (بالأيام)", "Duration (Days)")} htmlFor="qb-days">
              <input
                id="qb-days"
                type="number"
                min="1"
                dir="ltr"
                className="input bg-white font-mono"
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
              />
            </FormField>

            <FormField label={t("تاريخ انتهاء العرض", "Valid Until")} htmlFor="qb-valid">
              <input
                id="qb-valid"
                type="date"
                dir="ltr"
                className="input bg-white"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </FormField>
          </div>

          {/* Included Features & Custom Limits */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {t("المزايا والحدود المضمنة في العرض (تُفعّل تلقائيًا عند التحويل)", "Included Plan Features & Custom Quotas (Auto-Applied on Conversion)")}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {FEATURE_KEYS.map((f) => {
                const checked = featureMap[f.key] !== false;
                return (
                  <label
                    key={f.key}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                      checked ? "border-emerald-200 bg-emerald-50/60 text-emerald-900" : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setFeatureMap({ ...featureMap, [f.key]: e.target.checked })}
                    />
                    <span className="truncate">{ar ? f.ar : f.en}</span>
                  </label>
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <FormField label={t("حد الموظفين", "Max Staff")} htmlFor="qb-lim-u" helperText={t("فارغ = افتراضي الباقة", "Blank = plan default")}>
                <input id="qb-lim-u" type="number" min="1" dir="ltr" className="input font-mono" value={limitUsers} onChange={(e) => setLimitUsers(e.target.value)} />
              </FormField>
              <FormField label={t("العملاء المحتملون/شهر", "Leads / Month")} htmlFor="qb-lim-l">
                <input id="qb-lim-l" type="number" min="1" dir="ltr" className="input font-mono" value={limitLeads} onChange={(e) => setLimitLeads(e.target.value)} />
              </FormField>
              <FormField label={t("حد العملاء", "Max Customers")} htmlFor="qb-lim-c">
                <input id="qb-lim-c" type="number" min="1" dir="ltr" className="input font-mono" value={limitCustomers} onChange={(e) => setLimitCustomers(e.target.value)} />
              </FormField>
              <FormField label={t("حد المنتجات", "Max Products")} htmlFor="qb-lim-p">
                <input id="qb-lim-p" type="number" min="1" dir="ltr" className="input font-mono" value={limitProducts} onChange={(e) => setLimitProducts(e.target.value)} />
              </FormField>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{t("بنود العرض المالي", "Commercial Line Items")}</h3>
              <button
                type="button"
                onClick={() =>
                  setLines([...lines, { item_type: "ADDON", description: "", quantity: "1", unit_price: "0" }])
                }
                className="btn-outline btn-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t("إضافة بند", "Add Line")}</span>
              </button>
            </div>

            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 p-2.5">
                  <select
                    className="input sm:col-span-2 text-xs"
                    value={line.item_type}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, item_type: e.target.value as LineDraft["item_type"] };
                      setLines(next);
                    }}
                  >
                    <option value="PLAN">PLAN</option>
                    <option value="ADDON">ADDON</option>
                    <option value="FEATURE">FEATURE</option>
                    <option value="CUSTOM">CUSTOM</option>
                  </select>
                  <input
                    required
                    placeholder={t("وصف البند أو الخدمة...", "Line item description...")}
                    className="input sm:col-span-5"
                    value={line.description}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, description: e.target.value };
                      setLines(next);
                    }}
                  />
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    dir="ltr"
                    className="input sm:col-span-2 font-mono"
                    value={line.quantity}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, quantity: e.target.value };
                      setLines(next);
                    }}
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    className="input sm:col-span-2 font-mono"
                    value={line.unit_price}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, unit_price: e.target.value };
                      setLines(next);
                    }}
                  />
                  <button
                    type="button"
                    disabled={lines.length <= 1}
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg disabled:opacity-30 sm:col-span-1 flex justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Totals & Tax */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end rounded-xl bg-slate-50 border border-slate-200 p-4">
            <FormField label={t("العملة", "Currency")} htmlFor="qb-curr">
              <select id="qb-curr" className="input bg-white font-mono" value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)}>
                {currencyOptions.map((curr) => (
                  <option key={curr} value={curr}>
                    {curr}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label={t("قيمة الخصم", "Discount Amount")} htmlFor="qb-disc">
              <input id="qb-disc" type="number" min="0" step="0.01" dir="ltr" className="input bg-white font-mono" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />
            </FormField>
            <FormField label={t("نسبة الضريبة %", "Tax Rate %")} htmlFor="qb-tax">
              <input id="qb-tax" type="number" min="0" max="100" step="0.01" dir="ltr" className="input bg-white font-mono" value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} />
            </FormField>
            <div className="rounded-xl bg-slate-900 text-white p-3 text-end">
              <div className="text-[11px] text-slate-300">{t("الإجمالي شامل الضريبة", "Grand Total")}</div>
              <div className="ltr-nums text-lg font-bold font-mono">
                {formatMoney(totals.grand, currencyCode, locale)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={t("ملاحظات العرض", "Notes")} htmlFor="qb-notes">
              <textarea id="qb-notes" rows={2} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </FormField>
            <FormField label={t("الشروط والأحكام", "Terms & Conditions")} htmlFor="qb-terms">
              <textarea id="qb-terms" rows={2} className="input" value={terms} onChange={(e) => setTerms(e.target.value)} />
            </FormField>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">{t("حالة الإصدار:", "Initial Status:")}</label>
              <select
                className="input py-1.5 text-xs w-36"
                value={quoteStatus}
                onChange={(e) => setQuoteStatus(e.target.value as "DRAFT" | "SENT")}
              >
                <option value="SENT">{enumLabel("billing_status", "SENT", locale)}</option>
                <option value="DRAFT">{enumLabel("billing_status", "DRAFT", locale)}</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setIsBuilderOpen(false)} className="btn-outline">
                {t("إلغاء", "Cancel")}
              </button>
              <button type="submit" disabled={busy} className="btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                <span>{busy ? t("جارٍ الإنشاء...", "Creating...") : t("حفظ وإصدار العرض", "Create Quotation")}</span>
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </section>
  );
}
