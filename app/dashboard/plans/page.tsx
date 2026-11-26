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
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";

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
  multi_pipeline: { ar: "تعدد مسارات المبيعات (Multi-Pipeline)", en: "Multiple Sales Pipelines" },
  custom_fields: { ar: "الحقول والوسوم المخصصة", en: "Custom Taxonomy & Fields" },
  advanced_reports: { ar: "التقارير التحليلية المتقدمة", en: "Advanced Analytics Reports" },
  support_portal: { ar: "بوابة الدعم الفني", en: "Customer Support Portal" },
  priority_support: { ar: "أولوية الدعم و SLA", en: "Priority SLA Support" },
  api_access: { ar: "الربط البرمجي الخارجي (API)", en: "External API Access" },
};

const CURRENCIES = ["SAR", "EGP", "AED", "USD", "EUR", "KWD", "QAR"];

export default function PlansPage() {
  const ar = useLanguage().locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Plan | null>(null);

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
      const body = await providerGet<{ data: Plan[] }>("/api/v1/provider/plans");
      setPlans(body.data ?? []);
    } catch {
      setError(t("تعذر تحميل باقات المنصة.", "Unable to load subscription plans."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  function openEdit(plan: Plan) {
    setEditing(plan);
    setForm({
      display_name: plan.display_name,
      description: plan.description ?? "",
      monthly_price: plan.monthly_price ?? (plan.price_monthly_minor / 100).toFixed(2),
      yearly_price: plan.yearly_price ?? (plan.price_annual_minor / 100).toFixed(2),
      currency_code: plan.currency_code || plan.currency || "SAR",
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
      const err = caught as ApiError;
      toast.error(err.message || t("تعذر تحديث الباقة.", "Unable to update plan."));
    } finally {
      setBusy(false);
    }
  }

  const formatLimit = (val: number | null | undefined) =>
    val === null || val === undefined ? t("غير محدود", "Unlimited") : val.toLocaleString();

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          icon={<Layers className="h-5 w-5" />}
          title={t("إدارة الباقات والتسعير الديناميكي", "Dynamic Plans, Quotas & Feature Matrix")}
          subtitle={t(
            "تحكم كامل في أسعار الباقات الشهرية والسنوية، السعة التشغيلية، والمزايا الافتراضية مع حماية أسعار المشتركين الحاليين (Grandfathering).",
            "Configure monthly/annual pricing, operational quotas, and default feature flags with automatic price grandfathering for active subscribers.",
          )}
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
      </div>

      {/* Grandfathering Assurance Banner */}
      <div className="rounded-2xl border border-blue-100 bg-blue-50/70 px-5 py-3.5 flex items-center gap-3 text-xs text-blue-900">
        <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
        <span>
          {t(
            "حماية الأسعار المتفق عليها (Price Grandfathering): تعديل أسعار الباقات هنا يُطبّق على الاشتراكات الجديدة فقط، بينما تحتفظ جميع الشركات الحالية بسعرها المتفق عليه (agreed_price) حتى تغييره يدويًا.",
            "Price Grandfathering Active: Updating catalog prices applies to new subscriptions only; existing companies keep their locked agreed_price.",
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="stat-card animate-pulse space-y-4 h-96" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="stat-card">
          <EmptyState title={t("لا توجد باقات مسجلة بعد", "No subscription plans configured yet")} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isActive = plan.is_active ?? plan.status === "ACTIVE";
            const currency = plan.currency_code || plan.currency || "SAR";
            const monthly = Number.parseFloat(
              plan.monthly_price ?? String(plan.price_monthly_minor / 100),
            ).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const yearly = Number.parseFloat(
              plan.yearly_price ?? String(plan.price_annual_minor / 100),
            ).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

            return (
              <article
                key={plan.id}
                className="stat-card flex flex-col justify-between space-y-5 text-start"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{plan.display_name}</h2>
                      <p className="text-xs font-mono text-slate-400 uppercase mt-0.5">{plan.code}</p>
                      {plan.description && (
                        <p className="text-xs text-slate-500 mt-1.5">{plan.description}</p>
                      )}
                    </div>
                    <StatusBadge
                      status={isActive ? "ACTIVE" : "RETIRED"}
                      label={isActive ? t("نشطة", "Active") : t("مؤرشفة", "Retired")}
                      dot
                    />
                  </div>

                  <div className="py-3 border-y border-slate-100 space-y-1">
                    <div className="flex items-baseline gap-1.5" dir="ltr">
                      <span className="text-3xl font-bold text-[var(--primary)] tabular-nums">
                        {monthly}
                      </span>
                      <span className="text-sm font-semibold text-slate-500">{currency} / mo</span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono" dir="ltr">
                      {yearly} {currency} / yr
                    </div>
                  </div>

                  {/* Operational Quotas */}
                  <div className="space-y-2 text-xs">
                    <div className="font-bold text-slate-500 uppercase tracking-wider">
                      {t("الحدود التشغيلية", "Operational Quotas")}
                    </div>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <Users className="w-4 h-4 text-emerald-600" />
                          {t("الموظفون", "Team Users")}
                        </span>
                        <strong className="font-mono text-slate-900">
                          {formatLimit(plan.limits.max_users)}
                        </strong>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <TrendingUp className="w-4 h-4 text-blue-600" />
                          {t("العملاء المحتملون / شهر", "Leads / Month")}
                        </span>
                        <strong className="font-mono text-slate-900">
                          {formatLimit(plan.limits.max_leads_per_month)}
                        </strong>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <Building2 className="w-4 h-4 text-violet-600" />
                          {t("سجل العملاء", "Customers")}
                        </span>
                        <strong className="font-mono text-slate-900">
                          {formatLimit(plan.limits.max_customers)}
                        </strong>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <Package className="w-4 h-4 text-amber-600" />
                          {t("بنود الكتالوج", "Catalog Products")}
                        </span>
                        <strong className="font-mono text-slate-900">
                          {formatLimit(plan.limits.max_products)}
                        </strong>
                      </li>
                    </ul>
                  </div>

                  {/* Feature Flags */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="font-bold text-xs text-slate-500 uppercase tracking-wider">
                      {t("المزايا المضمّنة", "Included Features")}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 text-xs">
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

                <div className="pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEdit(plan)}
                    className="btn-outline w-full justify-center"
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
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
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
