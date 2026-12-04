"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Layers,
  Users,
  TrendingUp,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertCircle,
  Edit3,
  ShieldCheck,
  X,
  Save,
  Package,
  Building2,
  Coins,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatProviderError, providerGet, providerSend } from "@/lib/provider-api";
import {
  DEFAULT_CURRENCY_CATALOG,
  DEFAULT_SUPPORTED_CURRENCIES,
  formatMoney,
  formatNumber,
  type ProviderCurrencyCatalogItem,
  type ProviderCurrencySettings,
} from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { TabbedHub } from "@/components/ui/TabbedHub";
import { useProviderAuthz } from "@/components/auth/ProviderAuthorizationProvider";

type Plan = {
  id: string;
  code: string;
  display_name: string;
  description: string | null;
  status: string;
  is_active: boolean;
  currency: string;
  currency_code: string;
  monthly_price: string;
  yearly_price: string;
  price_monthly_minor: number;
  price_annual_minor: number;
  limits: Record<string, number | null>;
  features: Record<string, boolean>;
};

const FEATURE_LABELS: Record<string, { ar: string; en: string }> = {
  branding: { ar: "الهوية البصرية والشعار والختم", en: "White-Label Branding & Stamp" },
  products_catalog: { ar: "كتالوج المنتجات والخدمات", en: "Products & Services Catalog" },
  multi_pipeline: { ar: "تعدد مسارات المبيعات", en: "Multiple Sales Pipelines" },
  custom_fields: { ar: "الحقول والوسوم المخصصة", en: "Custom Taxonomy & Fields" },
  advanced_reports: { ar: "التقارير التحليلية المتقدمة", en: "Advanced Analytics Reports" },
  support_portal: { ar: "بوابة الدعم الفني", en: "Customer Support Portal" },
  priority_support: { ar: "أولوية الدعم واتفاقية مستوى الخدمة", en: "Priority SLA Support" },
  api_access: { ar: "الربط البرمجي الخارجي", en: "External API Access" },
};

export default function PlansPage() {
  const { has, hasAny } = useProviderAuthz();
  const canManagePlans = has("plans.manage");
  const canViewCurrency = hasAny(["plans.manage", "company.subscription.manage"]);
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Plan | null>(null);

  // Platform Billing Currency Settings State (CURR-02 / CURR-03)
  const [currencyCatalog, setCurrencyCatalog] = useState<ProviderCurrencyCatalogItem[]>(DEFAULT_CURRENCY_CATALOG);
  const [defaultCurrency, setDefaultCurrency] = useState("SAR");
  const [supportedCurrencies, setSupportedCurrencies] = useState<string[]>(DEFAULT_SUPPORTED_CURRENCIES);
  const [applyToExistingPlans, setApplyToExistingPlans] = useState(false);
  const [savingCurrency, setSavingCurrency] = useState(false);

  const [form, setForm] = useState({
    display_name: "",
    description: "",
    monthly_price: "0.00",
    yearly_price: "0.00",
    currency_code: "SAR",
    is_active: true,
    max_users: "",
    max_leads_per_month: "",
    max_customers: "",
    max_products: "",
    features: {} as Record<string, boolean>,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [plansBody, currBody] = await Promise.all([
        canManagePlans ? providerGet<{ data: Plan[] }>("/api/v1/provider/plans") : Promise.resolve({ data: [] as Plan[] }),
        providerGet<{ data: ProviderCurrencySettings }>("/api/v1/super/settings/currency").catch(() => null),
      ]);
      setPlans(plansBody.data ?? []);
      if (currBody?.data) {
        setDefaultCurrency(currBody.data.default_currency_code || "SAR");
        if (Array.isArray(currBody.data.supported_currencies) && currBody.data.supported_currencies.length > 0) {
          setSupportedCurrencies(currBody.data.supported_currencies);
        }
        if (Array.isArray(currBody.data.currency_catalog) && currBody.data.currency_catalog.length > 0) {
          setCurrencyCatalog(currBody.data.currency_catalog);
        }
      }
    } catch {
      setError(t("تعذر تحميل باقات المنصة.", "Unable to load subscription plans."));
    } finally {
      setLoading(false);
    }
  }, [t, canManagePlans]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleSupportedCurrency(code: string) {
    if (code === defaultCurrency) return;
    setSupportedCurrencies((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code],
    );
  }

  async function saveCurrencySettings(event: FormEvent) {
    event.preventDefault();
    if (savingCurrency) return;
    setSavingCurrency(true);
    try {
      const res = await providerSend<{
        data: ProviderCurrencySettings & { updated_plans_count?: number; applied_to_existing_plans?: boolean };
      }>("/api/v1/super/settings/currency", "PUT", {
        default_currency_code: defaultCurrency,
        supported_currencies: supportedCurrencies,
        apply_to_existing_plans: applyToExistingPlans,
      });
      setDefaultCurrency(res.data.default_currency_code);
      setSupportedCurrencies(res.data.supported_currencies);
      setApplyToExistingPlans(false);
      toast.success(
        res.data.applied_to_existing_plans
          ? t(
              `تم حفظ عملة المنصة (${res.data.default_currency_code}) وتحديث ${res.data.updated_plans_count ?? 0} باقة في الكتالوج.`,
              `Platform currency (${res.data.default_currency_code}) saved and ${res.data.updated_plans_count ?? 0} catalog plan(s) updated.`,
            )
          : t(
              `تم حفظ عملة الفوترة الافتراضية للمنصة (${res.data.default_currency_code}) بنجاح.`,
              `Platform default billing currency (${res.data.default_currency_code}) saved.`,
            ),
      );
      await load();
    } catch (caught) {
      toast.error(
        formatProviderError(caught, locale, {
          ar: "تعذر حفظ إعدادات عملة المنصة.",
          en: "Unable to save platform currency settings.",
        }),
      );
    } finally {
      setSavingCurrency(false);
    }
  }

  function openEdit(plan: Plan) {
    setEditing(plan);
    setForm({
      display_name: plan.display_name,
      description: plan.description ?? "",
      monthly_price: plan.monthly_price ?? (plan.price_monthly_minor / 100).toFixed(2),
      yearly_price: plan.yearly_price ?? (plan.price_annual_minor / 100).toFixed(2),
      currency_code: plan.currency_code || plan.currency || defaultCurrency,
      is_active: plan.is_active ?? plan.status === "ACTIVE",
      max_users: plan.limits.max_users != null ? String(plan.limits.max_users) : "",
      max_leads_per_month:
        plan.limits.max_leads_per_month != null ? String(plan.limits.max_leads_per_month) : "",
      max_customers: plan.limits.max_customers != null ? String(plan.limits.max_customers) : "",
      max_products: plan.limits.max_products != null ? String(plan.limits.max_products) : "",
      features: { ...plan.features },
    });
  }

  async function savePlan(event: FormEvent) {
    event.preventDefault();
    if (!editing || busy) return;
    setBusy(true);
    try {
      const parseLimit = (raw: string): number | null => {
        const trimmed = raw.trim();
        if (trimmed === "") return null;
        const parsed = Number.parseInt(trimmed, 10);
        return Number.isNaN(parsed) || parsed < 0 ? null : parsed;
      };

      await providerSend(`/api/v1/provider/plans/${editing.id}`, "PATCH", {
        display_name: form.display_name.trim(),
        description: form.description.trim() || null,
        monthly_price: Number.parseFloat(form.monthly_price || "0") || 0,
        yearly_price: Number.parseFloat(form.yearly_price || "0") || 0,
        currency_code: form.currency_code,
        is_active: form.is_active,
        limits: {
          max_users: parseLimit(form.max_users),
          max_leads_per_month: parseLimit(form.max_leads_per_month),
          max_customers: parseLimit(form.max_customers),
          max_products: parseLimit(form.max_products),
        },
        features: form.features,
      });

      toast.success(
        t(
          "تم تحديث تسعير ومزايا الباقة بنجاح (مع احتفاظ المشتركين الحاليين بأسعارهم المتفق عليها).",
          "Plan pricing, quotas & features updated (existing subscribers keep their grandfathered price).",
        ),
      );
      setEditing(null);
      await load();
    } catch (caught) {
      toast.error(
        formatProviderError(caught, locale, {
          ar: "تعذر تحديث الباقة.",
          en: "Unable to update plan.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  const formatLimit = (val: number | null | undefined) =>
    val === null || val === undefined
      ? t("غير محدود", "Unlimited")
      : formatNumber(val, locale, { isolate: false });

  const planModalCurrencyOptions = Array.from(
    new Set([...supportedCurrencies, ...(form.currency_code ? [form.currency_code] : [])]),
  );

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<Layers className="h-5 w-5" />}
        title={t("إدارة الباقات والتسعير الديناميكي", "Dynamic Plans, Quotas & Feature Matrix")}
        subtitle={
          ar ? (
            <>
              تحكم كامل في أسعار الباقات الشهرية والسنوية، السعة التشغيلية، والمزايا الافتراضية مع
              حماية أسعار المشتركين الحاليين{" "}
              <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                <bdi dir="ltr">Price Grandfathering</bdi>
              </span>
              .
            </>
          ) : (
            "Configure monthly/annual pricing, operational quotas, and default feature flags with automatic price grandfathering for active subscribers."
          )
        }
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="btn-outline"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>{t("تحديث", "Refresh")}</span>
          </button>
        }
      />

      <TabbedHub tabs={[{ key: "catalog", label: t("الباقات والأسعار", "Plans Catalog"), icon: <Layers className="h-4 w-4" />, allowed: canManagePlans }, { key: "currency", label: t("عملات المنصة", "Platform Currencies"), icon: <Coins className="h-4 w-4" />, allowed: canViewCurrency }]}>{activeTab => <>
      {activeTab === "currency" && <div className="space-y-3">
      {!canManagePlans && <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{t("يمكنك عرض إعدادات العملات؛ تعديلها يتطلب صلاحية إدارة الباقات.", "You can view platform currencies. Editing requires Plan Management access.")}</p>}

      {/* Platform Billing Currency Settings Card (CURR-02 / CURR-03) */}
      <form
        onSubmit={(e) => void saveCurrencySettings(e)}
        className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5 text-start"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[var(--primary)] flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t("عملة الفوترة الافتراضية للمنصة", "Platform Billing Currency")}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  "تحديد العملة الافتراضية والعملات المدعومة لباقات SaaS وعروض الأسعار وفواتير الاشتراكات.",
                  "Configure the default billing currency and enabled ISO-4217 currencies for plans, B2B quotations, and subscription invoices.",
                )}
              </p>
            </div>
          </div>
          <StatusBadge variant="info" label={`${t("الافتراضية:", "Default:")} ${defaultCurrency}`} dot />
        </div>

        <fieldset disabled={!canManagePlans} className="space-y-5"><div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2">
            <FormField label={t("العملة الافتراضية للمنصة", "Default Platform Currency")} htmlFor="platform-default-currency" required>
              <select
                id="platform-default-currency"
                className="input font-mono"
                value={defaultCurrency}
                onChange={(e) => {
                  const next = e.target.value;
                  setDefaultCurrency(next);
                  setSupportedCurrencies((prev) => (prev.includes(next) ? prev : [next, ...prev]));
                }}
              >
                {supportedCurrencies.map((code) => {
                  const entry = currencyCatalog.find((c) => c.code === code);
                  return (
                    <option key={code} value={code}>
                      {code} — {entry ? (ar ? entry.name_ar : entry.name_en) : code}
                    </option>
                  );
                })}
              </select>
            </FormField>
          </div>

          <div className="lg:col-span-8 space-y-2">
            <div className="text-xs font-bold text-slate-700">
              {t("العملات المدعومة في فوترة المنصة (ISO-4217)", "Enabled Platform Billing Currencies (ISO-4217)")}
            </div>
            <div className="flex flex-wrap gap-2">
              {currencyCatalog.map((item) => {
                const enabled = supportedCurrencies.includes(item.code);
                const isDefault = item.code === defaultCurrency;
                return (
                  <button
                    key={item.code}
                    type="button"
                    disabled={isDefault}
                    onClick={() => toggleSupportedCurrency(item.code)}
                    title={
                      isDefault
                        ? t("لا يمكن تعطيل العملة الافتراضية النشطة", "Active default currency cannot be disabled")
                        : undefined
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                      enabled
                        ? isDefault
                          ? "border-[var(--primary)] bg-[var(--primary)] text-white shadow-2xs cursor-not-allowed"
                          : "border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 cursor-pointer"
                        : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 cursor-pointer"
                    }`}
                  >
                    <span className="font-mono font-bold">{item.code}</span>
                    <span className="opacity-80">{ar ? item.name_ar : item.name_en}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
          <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={applyToExistingPlans}
              onChange={(e) => setApplyToExistingPlans(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>
              {t(
                `تحديث عملة الباقات الحالية في الكتالوج لتطابق العملة الافتراضية (${defaultCurrency})`,
                `Update existing plan catalog currency to match (${defaultCurrency})`,
              )}
            </span>
          </label>
          <p className="text-[11px] leading-relaxed text-slate-500 ps-6">
            {t(
              "ضمان العزل الكامل: الاشتراكات الحالية للشركات، وعروض الأسعار والفواتير التاريخية، وعملة نظام CRM الخاصة بكل شركة تبقى دون أي تغيير بنسبة 100%.",
              "Strict Decoupling Guarantee: Existing subscriptions, historical quotations/invoices, and each company's own CRM currency remain 100% unchanged.",
            )}
          </p>
        </div>

        {canManagePlans && <div className="flex justify-end">
          <button type="submit" disabled={savingCurrency} className="btn-primary btn-sm">
            <Save className="w-4 h-4" />
            <span>
              {savingCurrency
                ? t("جارٍ الحفظ…", "Saving…")
                : t("حفظ إعدادات العملة", "Save Currency Settings")}
            </span>
          </button>
        </div>}</fieldset>
      </form>
      </div>}

      {activeTab === "catalog" && <div className="space-y-6">

      {/* Grandfathering Assurance Banner */}
      <div className="rounded-2xl border border-blue-200/80 bg-blue-50/70 px-5 py-3.5 flex items-start sm:items-center gap-3 text-xs text-blue-950 leading-relaxed text-start">
        <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
        <span>
          {ar ? (
            <>
              <strong className="font-bold text-blue-950">حماية الأسعار المتفق عليها</strong>{" "}
              <span className="inline-flex rounded-md border border-blue-200 bg-white/85 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-800">
                <bdi dir="ltr">Price Grandfathering</bdi>
              </span>
              {" — "}تعديل أسعار الباقات هنا يُطبّق على الاشتراكات الجديدة فقط، بينما تحتفظ جميع
              الشركات الحالية بسعرها المتفق عليه{" "}
              <code className="rounded border border-blue-200/80 bg-white/85 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-900">
                <bdi dir="ltr">agreed_price</bdi>
              </code>{" "}
              حتى تغييره يدويًا.
            </>
          ) : (
            <>
              <strong className="font-bold text-blue-950">Price Grandfathering Active:</strong>{" "}
              Updating catalog prices applies to new subscriptions only; existing companies keep
              their locked{" "}
              <code className="rounded border border-blue-200/80 bg-white/85 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-900">
                <bdi dir="ltr">agreed_price</bdi>
              </code>
              .
            </>
          )}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 items-stretch gap-6">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="stat-card animate-pulse space-y-4 h-96" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="stat-card">
          <EmptyState title={t("لا توجد باقات مسجلة بعد", "No subscription plans configured yet")} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 items-stretch gap-6">
          {plans.map((plan, planIndex) => {
            const isActive = plan.is_active ?? plan.status === "ACTIVE";
            const currency = plan.currency_code || plan.currency || defaultCurrency;
            const normalizedCode = plan.code.trim().toUpperCase();
            const hasExplicitPro = plans.some((p) => {
              const code = p.code.trim().toUpperCase();
              return code === "PRO" || code === "PROFESSIONAL";
            });
            const isRecommended =
              normalizedCode === "PRO" ||
              normalizedCode === "PROFESSIONAL" ||
              (!hasExplicitPro && plans.length === 3 && planIndex === 1);
            const monthlyFormatted = formatMoney(
              plan.monthly_price ?? plan.price_monthly_minor / 100,
              currency,
              locale,
            );
            const yearlyFormatted = formatMoney(
              plan.yearly_price ?? plan.price_annual_minor / 100,
              currency,
              locale,
            );

            return (
              <article
                key={plan.id}
                className={`relative overflow-hidden stat-card h-full flex flex-col justify-between gap-5 text-start ${
                  isRecommended
                    ? "border-[var(--primary)]/60 ring-2 ring-[var(--primary)]/15 shadow-md"
                    : ""
                }`.trim()}
              >
                {isRecommended && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[var(--primary)] via-indigo-500 to-emerald-500"
                  />
                )}

                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{plan.display_name}</h2>
                        {isRecommended && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 whitespace-nowrap">
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span>{t("الأكثر شيوعًا", "Most Popular")}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-slate-400 uppercase">
                        <bdi dir="ltr">{plan.code}</bdi>
                      </p>
                      {plan.description && (
                        <p className="text-xs text-slate-500 leading-relaxed pt-0.5">
                          {plan.description}
                        </p>
                      )}
                    </div>
                    <StatusBadge
                      status={isActive ? "ACTIVE" : "RETIRED"}
                      label={isActive ? t("نشطة", "Active") : t("مؤرشفة", "Retired")}
                      dot
                    />
                  </div>

                  <div
                    className={`rounded-xl border px-4 py-3.5 space-y-2 ${
                      isRecommended
                        ? "border-blue-100 bg-blue-50/50"
                        : "border-slate-100 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="ltr-nums text-2xl font-extrabold text-[var(--primary)]">
                        {monthlyFormatted}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                        {t("/ شهريًا", "/ mo")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-200/70 pt-2">
                      <span>{t("الاشتراك السنوي", "Annual billing")}</span>
                      <span className="ltr-nums font-mono font-semibold text-slate-700">
                        {yearlyFormatted} {t("/ سنة", "/ yr")}
                      </span>
                    </div>
                  </div>

                  {/* Operational Quotas */}
                  <div className="space-y-2.5 text-xs">
                    <div className="font-bold text-slate-500 uppercase tracking-wider">
                      {t("الحدود التشغيلية", "Operational Quotas")}
                    </div>
                    <ul className="divide-y divide-slate-100 text-sm text-slate-700">
                      <li className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                          {t("الموظفون", "Team Users")}
                        </span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {formatLimit(plan.limits.max_users)}
                        </strong>
                      </li>
                      <li className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <TrendingUp className="w-4 h-4 text-blue-600 shrink-0" />
                          {t("العملاء المحتملون / شهر", "Leads / Month")}
                        </span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {formatLimit(plan.limits.max_leads_per_month)}
                        </strong>
                      </li>
                      <li className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <Building2 className="w-4 h-4 text-violet-600 shrink-0" />
                          {t("سجل العملاء", "Customers")}
                        </span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {formatLimit(plan.limits.max_customers)}
                        </strong>
                      </li>
                      <li className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <Package className="w-4 h-4 text-amber-600 shrink-0" />
                          {t("بنود الكتالوج", "Catalog Products")}
                        </span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {formatLimit(plan.limits.max_products)}
                        </strong>
                      </li>
                    </ul>
                  </div>

                  {/* Feature Flags */}
                  <div className="space-y-2.5 pt-4 border-t border-slate-100">
                    <div className="font-bold text-xs text-slate-500 uppercase tracking-wider">
                      {t("المزايا المضمّنة", "Included Features")}
                    </div>
                    <div className="grid grid-cols-1 gap-2 text-xs">
                      {Object.entries(FEATURE_LABELS).map(([key, labels]) => {
                        const enabled = plan.features?.[key] !== false;
                        return (
                          <div
                            key={key}
                            className={`flex items-center gap-2 ${
                              enabled ? "text-slate-700" : "text-slate-400 line-through"
                            }`}
                          >
                            {enabled ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                            )}
                            <span>{ar ? labels.ar : labels.en}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEdit(plan)}
                    className={`${isRecommended ? "btn-primary" : "btn-outline"} w-full justify-center`}
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>{t("تعديل التسعير والمزايا والحدود", "Edit Pricing, Limits & Features")}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      </div>}
      </>}</TabbedHub>

      {/* Edit Plan Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-start">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {t(`تعديل باقة: ${editing.display_name}`, `Edit Plan: ${editing.display_name}`)}
                </h2>
                <p className="text-xs font-mono text-slate-500 uppercase">{editing.code}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void savePlan(e)} className="p-6 overflow-y-auto space-y-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                {t(
                  "تنبيه التسعير المحمي: الشركات المشتركة حاليًا لن يتغير سعرها المتفق عليه تلقائيًا؛ يُطبق السعر الجديد على التعاقدات الجديدة فقط.",
                  "Grandfathering Guarantee: Active company subscriptions retain their existing agreed_price; new prices apply to new assignments.",
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label={t("اسم الباقة الظاهر", "Display Name")} htmlFor="pl-name" required>
                  <input
                    id="pl-name"
                    required
                    maxLength={120}
                    className="input"
                    value={form.display_name}
                    onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                  />
                </FormField>

                <FormField label={t("العملة (ISO)", "Currency")} htmlFor="pl-curr" required>
                  <select
                    id="pl-curr"
                    className="input font-mono"
                    value={form.currency_code}
                    onChange={(e) => setForm({ ...form, currency_code: e.target.value })}
                  >
                    {planModalCurrencyOptions.map((c) => {
                      const item = currencyCatalog.find((entry) => entry.code === c);
                      return (
                        <option key={c} value={c}>
                          {c}{item ? ` — ${ar ? item.name_ar : item.name_en}` : ""}
                        </option>
                      );
                    })}
                  </select>
                </FormField>
              </div>

              <FormField label={t("وصف تسويقي مختصر", "Plan Description")} htmlFor="pl-desc">
                <input
                  id="pl-desc"
                  maxLength={500}
                  className="input"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder={t("مثال: مثالية للفرق المتنامية والشركات المتوسطة", "e.g. Ideal for scaling B2B sales teams")}
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label={t("السعر الشهري", "Monthly Price")} htmlFor="pl-monthly" required>
                  <input
                    id="pl-monthly"
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    className="input font-mono"
                    value={form.monthly_price}
                    onChange={(e) => setForm({ ...form, monthly_price: e.target.value })}
                  />
                </FormField>

                <FormField label={t("السعر السنوي", "Annual Price")} htmlFor="pl-yearly" required>
                  <input
                    id="pl-yearly"
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    className="input font-mono"
                    value={form.yearly_price}
                    onChange={(e) => setForm({ ...form, yearly_price: e.target.value })}
                  />
                </FormField>
              </div>

              {/* Limits */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-700">
                  {t(
                    "الحدود الرقمية الافتراضية (اترك الحقل فارغًا ليكون غير محدود)",
                    "Default Numeric Quotas (leave blank for Unlimited)",
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <FormField label={t("الموظفون", "Max Users")} htmlFor="lim-users">
                    <input
                      id="lim-users"
                      type="number"
                      min="0"
                      dir="ltr"
                      className="input bg-white font-mono"
                      placeholder="∞"
                      value={form.max_users}
                      onChange={(e) => setForm({ ...form, max_users: e.target.value })}
                    />
                  </FormField>
                  <FormField label={t("Leads / شهر", "Leads / Mo")} htmlFor="lim-leads">
                    <input
                      id="lim-leads"
                      type="number"
                      min="0"
                      dir="ltr"
                      className="input bg-white font-mono"
                      placeholder="∞"
                      value={form.max_leads_per_month}
                      onChange={(e) => setForm({ ...form, max_leads_per_month: e.target.value })}
                    />
                  </FormField>
                  <FormField label={t("العملاء", "Customers")} htmlFor="lim-cust">
                    <input
                      id="lim-cust"
                      type="number"
                      min="0"
                      dir="ltr"
                      className="input bg-white font-mono"
                      placeholder="∞"
                      value={form.max_customers}
                      onChange={(e) => setForm({ ...form, max_customers: e.target.value })}
                    />
                  </FormField>
                  <FormField label={t("المنتجات", "Products")} htmlFor="lim-prod">
                    <input
                      id="lim-prod"
                      type="number"
                      min="0"
                      dir="ltr"
                      className="input bg-white font-mono"
                      placeholder="∞"
                      value={form.max_products}
                      onChange={(e) => setForm({ ...form, max_products: e.target.value })}
                    />
                  </FormField>
                </div>
              </div>

              {/* Features */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-700">
                  {t("مصفوفة المزايا الافتراضية للباقة", "Default Feature Flags")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Object.entries(FEATURE_LABELS).map(([key, labels]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={form.features[key] !== false}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            features: { ...form.features, [key]: e.target.checked },
                          })
                        }
                        className="rounded border-slate-300"
                      />
                      <span>{ar ? labels.ar : labels.en}</span>
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>{t("الباقة نشطة ومتاحة للتعيين للشركات الجديدة", "Plan is active and assignable")}</span>
              </label>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditing(null)}
                  className="btn-outline"
                >
                  {t("إلغاء", "Cancel")}
                </button>
                <button type="submit" disabled={busy} className="btn-primary">
                  <Save className="w-4 h-4" />
                  <span>{busy ? t("جارٍ الحفظ…", "Saving…") : t("حفظ التعديلات", "Save Plan")}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
