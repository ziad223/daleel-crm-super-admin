"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Building2,
  Globe,
  Layers,
  Calendar,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Sliders,
  Activity,
  ShieldCheck,
  FlaskConical,
  RotateCcw,
  Rocket,
  TrendingUp,
  AlertTriangle,
  Save,
  LifeBuoy,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";

type PlanOption = {
  id: string;
  code: string;
  display_name: string;
  monthly_price?: string;
  yearly_price?: string;
  currency_code?: string;
};

type FeatureEntry = {
  feature_key: string;
  effective: boolean;
  plan_default: boolean;
  override: boolean | null;
  reason: string | null;
  source: string;
};

type LimitEntry = {
  limit_key: string;
  effective: number | null;
  plan_default: number | null;
  override: number | null;
  has_override: boolean;
  reason: string | null;
  source: string;
  current_usage: number;
  usage_percent: number | null;
  over_limit: boolean;
};

type EntitlementsPayload = {
  company: {
    id: string;
    display_name: string;
    slug: string;
    status: string;
    hostname: string | null;
    is_demo: boolean;
    demo_template: string | null;
    demo_expires_at: string | null;
    demo_last_reset_at: string | null;
  };
  subscription: {
    id: string;
    plan_id: string;
    plan_code: string;
    plan_name: string;
    billing_cycle: string;
    status: string;
    agreed_price: string | null;
    currency_code: string;
    starts_at: string | null;
    ends_at: string | null;
    grace_ends_at: string | null;
    custom_duration_days: number | null;
    notes: string | null;
  } | null;
  features: Record<string, FeatureEntry>;
  limits: Record<string, LimitEntry>;
  usage: {
    active_staff_count: number;
    total_staff_count: number;
    leads_count: number;
    leads_this_month: number;
    customers_count: number;
    deals_count: number;
    products_count: number;
    quotations_count: number;
    invoices_count: number;
    last_staff_login_at: string | null;
  };
  health: {
    near_limit_keys: string[];
    upsell_signal: boolean;
    inactive_days: number | null;
    churn_risk: boolean;
    privacy_mode: string;
  };
};

const FEATURE_LABELS: Record<string, { ar: string; en: string }> = {
  branding: { ar: "الهوية البصرية والشعار والختم", en: "White-Label Branding & Stamp" },
  products_catalog: { ar: "كتالوج المنتجات والخدمات", en: "Products & Services Catalog" },
  multi_pipeline: { ar: "تعدد مسارات المبيعات", en: "Multiple Sales Pipelines" },
  custom_fields: { ar: "المصادر والوسوم المخصصة", en: "Custom Sources & Tags" },
  advanced_reports: { ar: "التقارير التحليلية المتقدمة", en: "Advanced Analytics Reports" },
  support_portal: { ar: "بوابة الدعم الفني", en: "Support Portal" },
  priority_support: { ar: "أولوية الدعم و SLA", en: "Priority SLA Support" },
  api_access: { ar: "الربط البرمجي الخارجي (API)", en: "External API Access" },
};

const LIMIT_LABELS: Record<string, { ar: string; en: string }> = {
  max_users: { ar: "مقاعد الموظفين (Staff Seats)", en: "Team Staff Seats" },
  max_leads_per_month: { ar: "العملاء المحتملون هذا الشهر", en: "Leads Created This Month" },
  max_customers: { ar: "إجمالي ملفات العملاء", en: "Total Customer Profiles" },
  max_products: { ar: "بنود المنتجات والخدمات النشطة", en: "Active Catalog Items" },
};

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ar = useLanguage().locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);
  const BackIcon = ar ? ArrowRight : ArrowLeft;

  const [data, setData] = useState<EntitlementsPayload | null>(null);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [activeTab, setActiveTab] = useState<"plan" | "features" | "radar" | "demo">("radar");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Plan Form State
  const [planForm, setPlanForm] = useState({
    plan_id: "",
    billing_cycle: "MONTHLY",
    agreed_price: "",
    duration_days: "",
    ends_at: "",
    grace_days: "7",
    status: "ACTIVE",
    reason: "",
  });

  // Feature Overrides State: 'inherit' | 'true' | 'false'
  const [featureDraft, setFeatureDraft] = useState<Record<string, "inherit" | "true" | "false">>({});
  const [featureReason, setFeatureReason] = useState("");

  // Limit Overrides State: mode 'inherit' | 'unlimited' | 'custom'
  const [limitDraft, setLimitDraft] = useState<
    Record<string, { mode: "inherit" | "unlimited" | "custom"; value: string }>
  >({});
  const [limitReason, setLimitReason] = useState("");

  // Demo Convert State
  const [convertForm, setConvertForm] = useState({
    plan_id: "",
    billing_cycle: "MONTHLY",
    duration_days: "30",
    agreed_price: "",
    clear_demo_data: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [entRes, plansRes] = await Promise.all([
        providerGet<{ data: EntitlementsPayload }>(`/api/v1/provider/companies/${id}/entitlements`),
        providerGet<{ data: PlanOption[] }>("/api/v1/provider/plans").catch(() => ({
          data: [] as PlanOption[],
        })),
      ]);
      const ent = entRes.data;
      setData(ent);
      setPlans(plansRes.data ?? []);

      const sub = ent.subscription;
      const defaultPlanId = sub?.plan_id || plansRes.data?.[0]?.id || "";
      setPlanForm({
        plan_id: defaultPlanId,
        billing_cycle: sub?.billing_cycle || "MONTHLY",
        agreed_price: sub?.agreed_price ?? "",
        duration_days: sub?.custom_duration_days ? String(sub.custom_duration_days) : "",
        ends_at: sub?.ends_at ? sub.ends_at.slice(0, 10) : "",
        grace_days: "7",
        status: sub?.status || "ACTIVE",
        reason: "",
      });

      setConvertForm((prev) => ({
        ...prev,
        plan_id: prev.plan_id || defaultPlanId,
      }));

      const fDraft: Record<string, "inherit" | "true" | "false"> = {};
      for (const [k, entry] of Object.entries(ent.features)) {
        fDraft[k] = entry.override === null ? "inherit" : entry.override ? "true" : "false";
      }
      setFeatureDraft(fDraft);

      const lDraft: Record<string, { mode: "inherit" | "unlimited" | "custom"; value: string }> = {};
      for (const [k, entry] of Object.entries(ent.limits)) {
        if (!entry.has_override) {
          lDraft[k] = { mode: "inherit", value: entry.plan_default != null ? String(entry.plan_default) : "" };
        } else if (entry.override === null) {
          lDraft[k] = { mode: "unlimited", value: "" };
        } else {
          lDraft[k] = { mode: "custom", value: String(entry.override) };
        }
      }
      setLimitDraft(lDraft);
    } catch {
      setError(t("تعذر تحميل بيانات الشركة واستحقاقاتها.", "Unable to load company entitlements."));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSavePlan(event: FormEvent) {
    event.preventDefault();
    if (busy || !planForm.plan_id) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await providerSend(`/api/v1/provider/companies/${id}/plan`, "PUT", {
        plan_id: planForm.plan_id,
        billing_cycle: planForm.billing_cycle,
        agreed_price: planForm.agreed_price !== "" ? Number.parseFloat(planForm.agreed_price) : null,
        duration_days:
          planForm.duration_days !== "" ? Number.parseInt(planForm.duration_days, 10) : null,
        ends_at: planForm.ends_at || null,
        grace_days: planForm.grace_days !== "" ? Number.parseInt(planForm.grace_days, 10) : 0,
        status: planForm.status,
        reason: planForm.reason.trim() || null,
      });
      const ok = t(
        "تم تحديث الباقة وفترة الاشتراك وفترة السماح بأمان دون المساس ببيانات الشركة.",
        "Plan, custom duration & grace period updated safely with zero data loss.",
      );
      setMessage(ok);
      toast.success(ok);
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg = err.message || t("تعذر تحديث اشتراك الشركة.", "Unable to update subscription.");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveFeatures(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const overrides = Object.entries(featureDraft).map(([feature_key, state]) => ({
        feature_key,
        is_enabled: state === "inherit" ? null : state === "true",
      }));
      await providerSend(`/api/v1/provider/companies/${id}/features`, "PUT", {
        overrides,
        reason: featureReason.trim() || "Updated from Super Admin Entitlement Matrix",
      });
      const ok = t("تم تحديث استثناءات المزايا للشركة فورًا.", "Company feature overrides saved & cache invalidated.");
      setMessage(ok);
      toast.success(ok);
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg = err.message || t("تعذر تحديث المزايا.", "Unable to update feature flags.");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveLimits(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const overrides = Object.entries(limitDraft).map(([limit_key, entry]) => {
        if (entry.mode === "inherit") {
          return { limit_key, limit_value: null, clear: true };
        }
        if (entry.mode === "unlimited") {
          return { limit_key, limit_value: null, clear: false };
        }
        return {
          limit_key,
          limit_value: Math.max(0, Number.parseInt(entry.value || "0", 10) || 0),
          clear: false,
        };
      });
      await providerSend(`/api/v1/provider/companies/${id}/limits`, "PUT", {
        overrides,
        reason: limitReason.trim() || "Quota override from Super Admin",
      });
      const ok = t("تم تحديث حدود السعة المخصصة للشركة.", "Custom quota overrides saved.");
      setMessage(ok);
      toast.success(ok);
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg = err.message || t("تعذر تحديث الحدود.", "Unable to update limits.");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    if (!data?.company.is_demo || busy) return;
    if (
      !window.confirm(
        t(
          `هل تريد إعادة ضبط بيانات الديمو لشركة "${data.company.display_name}" إلى حالتها الافتراضية؟`,
          `Reset all sample CRM records for demo sandbox "${data.company.display_name}"?`,
        ),
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await providerSend(`/api/v1/provider/companies/${id}/demo/reset`, "POST", {
        demo_template: data.company.demo_template || "general",
        demo_locale: ar ? "ar" : "en",
      });
      toast.success(t("تمت إعادة ضبط وتوليد بيانات الديمو بنجاح.", "Demo sandbox data reset & re-seeded."));
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      toast.error(err.message || t("تعذر إعادة ضبط الديمو.", "Unable to reset demo sandbox."));
    } finally {
      setBusy(false);
    }
  }

  async function handleConvertDemo(event: FormEvent) {
    event.preventDefault();
    if (busy || !convertForm.plan_id) return;
    setBusy(true);
    setError("");
    try {
      await providerSend(`/api/v1/provider/companies/${id}/demo/convert`, "POST", {
        plan_id: convertForm.plan_id,
        billing_cycle: convertForm.billing_cycle,
        duration_days: Number.parseInt(convertForm.duration_days || "30", 10) || 30,
        agreed_price:
          convertForm.agreed_price !== "" ? Number.parseFloat(convertForm.agreed_price) : null,
        clear_demo_data: convertForm.clear_demo_data,
      });
      toast.success(
        t("تم تحويل الشركة إلى حساب مدفوع نشط بنجاح!", "Converted to a live paid workspace!"),
      );
      setActiveTab("radar");
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      toast.error(err.message || t("تعذر تحويل الحساب.", "Unable to convert demo company."));
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-32 rounded-2xl border border-slate-100 bg-white animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="stat-card h-28 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 font-medium">
        {error || t("الشركة غير موجودة.", "Company not found.")}
      </div>
    );
  }

  const { company, subscription, features, limits, usage, health } = data;
  const hostUrl = company.hostname ? `https://${company.hostname}` : null;

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          breadcrumb={
            <Link
              href="/dashboard/companies"
              className="inline-flex items-center gap-1.5 hover:text-[var(--primary)]"
            >
              <BackIcon className="w-3.5 h-3.5" />
              <span>{t("العودة لقائمة الشركات", "Back to Companies")}</span>
            </Link>
          }
          icon={<Building2 className="h-5 w-5" />}
          title={company.display_name}
          badge={
            <div className="inline-flex items-center gap-2">
              <StatusBadge status={company.status} dot />
              {company.is_demo && (
                <StatusBadge
                  variant="info"
                  label={t(`بيئة ديمو (${company.demo_template ?? "general"})`, `Demo Sandbox (${company.demo_template ?? "general"})`)}
                />
              )}
            </div>
          }
          subtitle={
            <span dir="ltr" className="font-mono text-xs">
              {company.hostname ?? company.slug}
            </span>
          }
          actions={
            <>
              <button
                type="button"
                disabled={loading || busy}
                onClick={() => void load()}
                className="btn-outline"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                <span>{t("تحديث", "Refresh")}</span>
              </button>
              {hostUrl && (
                <a
                  href={hostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{t("فتح مساحة الشركة", "Open Workspace")}</span>
                </a>
              )}
            </>
          }
        />
      </div>

      {/* Demo Sandbox Quick Bar */}
      {company.is_demo && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-start">
            <FlaskConical className="w-5 h-5 text-violet-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-violet-950">
                {t("بيئة ديمو تفاعلية نشطة", "Interactive Demo Sandbox Environment")}
              </h3>
              <p className="text-xs text-violet-800 mt-0.5">
                {company.demo_expires_at
                  ? `${t("تنتهي الصلاحية في:", "Expires on:")} ${new Date(company.demo_expires_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}`
                  : t("مساحة تجريبية معزولة عن مؤشرات الإيرادات", "Excluded from paid MRR metrics")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResetDemo()}
              className="btn-outline btn-sm bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t("إعادة ضبط بيانات الديمو", "Reset Demo Data")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("demo")}
              className="btn-primary btn-sm"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>{t("تحويل إلى شركة فعلية", "Convert to Live Company")}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span className="font-medium">{message}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t("الباقة الحالية", "Assigned Plan")}
          value={subscription?.plan_name ?? subscription?.plan_code ?? t("غير مخصصة", "Unassigned")}
          tone="primary"
          icon={<Layers className="w-5 h-5" />}
          subtitle={
            subscription?.agreed_price != null
              ? `${subscription.agreed_price} ${subscription.currency_code} (${subscription.billing_cycle})`
              : undefined
          }
        />
        <StatCard
          label={t("حالة الاشتراك", "Subscription Status")}
          value={subscription?.status ?? t("غير مفعل", "None")}
          tone={subscription?.status === "GRACE" ? "amber" : "emerald"}
          icon={<Building2 className="w-5 h-5" />}
          badge={<StatusBadge status={subscription?.status ?? "INACTIVE"} dot />}
        />
        <StatCard
          label={t("نهاية الفترة الحالية", "Period Ends")}
          value={
            subscription?.ends_at
              ? new Date(subscription.ends_at).toLocaleDateString(ar ? "ar-SA" : "en-US")
              : t("مفتوحة", "Open-ended")
          }
          tone="amber"
          icon={<Calendar className="w-5 h-5" />}
          subtitle={
            subscription?.grace_ends_at
              ? `${t("سماح حتى:", "Grace until:")} ${new Date(subscription.grace_ends_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}`
              : undefined
          }
        />
        <StatCard
          label={t("آخر دخول لفريق الشركة", "Last Staff Login")}
          value={
            usage.last_staff_login_at
              ? new Date(usage.last_staff_login_at).toLocaleDateString(ar ? "ar-SA" : "en-US")
              : t("لم يسجل دخول بعد", "Never signed in")
          }
          tone={health.churn_risk ? "rose" : "blue"}
          icon={<Activity className="w-5 h-5" />}
          badge={
            health.upsell_signal ? (
              <StatusBadge variant="info" label={t("فرصة ترقية", "Upsell")} />
            ) : health.churn_risk ? (
              <StatusBadge variant="warning" label={t("خامل", "Churn Risk")} />
            ) : undefined
          }
        />
      </div>

      {/* Quick Support & B2B Commercial Triage Strip */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-start">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[var(--primary)] flex items-center justify-center shrink-0">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              {t("الدعم الفني والفوترة التجارية للشركة", "Support Triage & B2B Commercial Billing")}
            </div>
            <div className="text-xs text-slate-500">
              {t(
                "استعراض تذاكر الدعم الفني الخاصة بهذه الشركة أو إدارة فواتير وعروض أسعار اشتراكها.",
                "View support tickets opened by this company or manage its B2B quotations and subscription invoices.",
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={`/dashboard/tickets?tenant_id=${encodeURIComponent(company.id)}`}
            className="btn-outline btn-sm inline-flex items-center gap-1.5"
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>{t("تذاكر دعم الشركة", "Support Tickets")}</span>
          </Link>
          <Link
            href="/dashboard/billing/invoices"
            className="btn-outline btn-sm inline-flex items-center gap-1.5"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{t("فواتير الاشتراك", "Subscription Invoices")}</span>
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("radar")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
            activeTab === "radar"
              ? "bg-[var(--primary)] text-white shadow-xs"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>{t("رادار الاستخدام وحدود السعة", "Usage Radar & Limit Overrides")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("plan")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
            activeTab === "plan"
              ? "bg-[var(--primary)] text-white shadow-xs"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{t("الباقة والمدة وفترة السماح", "Plan, Price & Grace Period")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("features")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
            activeTab === "features"
              ? "bg-[var(--primary)] text-white shadow-xs"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>{t("مصفوفة استثناءات المزايا", "Feature Flags Matrix")}</span>
        </button>

        {company.is_demo && (
          <button
            type="button"
            onClick={() => setActiveTab("demo")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              activeTab === "demo"
                ? "bg-violet-600 text-white shadow-xs"
                : "bg-white text-violet-700 border border-violet-200 hover:bg-violet-50"
            }`}
          >
            <Rocket className="w-4 h-4" />
            <span>{t("إدارة وتحويل الديمو", "Demo Controls & Conversion")}</span>
          </button>
        )}
      </div>

      {/* TAB 1: USAGE RADAR & LIMIT OVERRIDES */}
      {activeTab === "radar" && (
        <form
          onSubmit={(e) => void handleSaveLimits(e)}
          className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 text-start"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {t("رادار الاستهلاك الآمن واستثناءات السعة", "Privacy-Safe Usage Radar & Quota Overrides")}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  "مؤشرات مجمعة رقميًا فقط دون أي وصول لأسماء العملاء أو الصفقات أو البيانات الشخصية.",
                  "Aggregate integer counters only — Provider role has zero SELECT access to tenant PII.",
                )}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 shrink-0">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{t("عزل تام عن بيانات العملاء (Zero PII)", "Zero-PII Isolated Aggregate")}</span>
            </div>
          </div>

          {/* Health Signals */}
          {(health.upsell_signal || health.churn_risk) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {health.upsell_signal && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 flex items-center gap-3 text-xs text-blue-900">
                  <TrendingUp className="w-5 h-5 text-blue-600 shrink-0" />
                  <div>
                    <strong className="block font-bold">
                      {t("إشارة توسع وترقية (Near Limit ≥ 80%)", "Upsell Opportunity (Near Quota ≥ 80%)")}
                    </strong>
                    <span>
                      {t(
                        "الشركة تقترب من استنفاد حدود باقتها الحالية — مرشحة للترقية إلى باقة أعلى.",
                        "Tenant is approaching plan capacity limits — prime candidate for tier upgrade.",
                      )}
                    </span>
                  </div>
                </div>
              )}
              {health.churn_risk && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 flex items-center gap-3 text-xs text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <strong className="block font-bold">
                      {t("تنبيه خمول (Churn Risk)", "Inactivity / Churn Risk")}
                    </strong>
                    <span>
                      {health.inactive_days === null
                        ? t("لم يسجل فريق الشركة أي دخول حتى الآن.", "No staff member has signed in yet.")
                        : t(
                            `لم يسجل دخول منذ ${health.inactive_days} يومًا — يُنصح بالتواصل للمتابعة.`,
                            `No staff login in ${health.inactive_days} days — consider proactive outreach.`,
                          )}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Aggregate Activity Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: t("الموظفون النشطون", "Active Staff"), val: usage.active_staff_count },
              { label: t("إجمالي Leads", "Total Leads"), val: usage.leads_count },
              { label: t("الصفقات", "Deals"), val: usage.deals_count },
              { label: t("عروض الأسعار", "Quotations"), val: usage.quotations_count },
              { label: t("الفواتير", "Sales Invoices"), val: usage.invoices_count },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-center">
                <div className="text-xl font-bold text-slate-900 tabular-nums">{item.val}</div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">{item.label}</div>
              </div>
            ))}
          </div>

          {/* Progress Bars + Limit Override Controls */}
          <div className="space-y-4">
            {Object.entries(LIMIT_LABELS).map(([key, labels]) => {
              const item = limits[key];
              if (!item) return null;
              const draft = limitDraft[key] ?? { mode: "inherit", value: "" };
              const pct = item.usage_percent != null ? Math.min(100, item.usage_percent) : 15;
              const barColor = item.over_limit
                ? "bg-red-500"
                : (item.usage_percent ?? 0) >= 80
                  ? "bg-amber-500"
                  : "bg-emerald-500";

              return (
                <div key={key} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-sm text-slate-900">
                        {ar ? labels.ar : labels.en}
                      </span>
                      <span className="mx-2 text-xs font-mono text-slate-400">({key})</span>
                      {item.has_override && (
                        <StatusBadge variant="info" label={t("استثناء مخصص", "Custom Override")} />
                      )}
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900" dir="ltr">
                      {item.current_usage} /{" "}
                      {item.effective === null ? t("غير محدود", "Unlimited") : item.effective}
                    </div>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        item.effective === null ? "bg-blue-500" : barColor
                      }`}
                      style={{ width: `${item.effective === null ? 20 : pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-slate-500">
                      {t("الحد الافتراضي للباقة:", "Plan default:")}{" "}
                      <strong>
                        {item.plan_default === null ? t("غير محدود", "Unlimited") : item.plan_default}
                      </strong>
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        className="input py-1.5 text-xs w-auto"
                        value={draft.mode}
                        onChange={(e) =>
                          setLimitDraft({
                            ...limitDraft,
                            [key]: {
                              ...draft,
                              mode: e.target.value as "inherit" | "unlimited" | "custom",
                            },
                          })
                        }
                      >
                        <option value="inherit">{t("وراثة حد الباقة", "Inherit Plan Default")}</option>
                        <option value="unlimited">{t("استثناء: غير محدود", "Override: Unlimited")}</option>
                        <option value="custom">{t("استثناء برقم مخصص", "Override: Custom Cap")}</option>
                      </select>

                      {draft.mode === "custom" && (
                        <input
                          type="number"
                          min="0"
                          dir="ltr"
                          className="input py-1.5 text-xs font-mono w-28"
                          value={draft.value}
                          onChange={(e) =>
                            setLimitDraft({
                              ...limitDraft,
                              [key]: { ...draft, value: e.target.value },
                            })
                          }
                          placeholder="100"
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex-1">
              <FormField label={t("سبب التعديل (لأغراض التدقيق)", "Audit Reason")} htmlFor="lim-reason">
                <input
                  id="lim-reason"
                  maxLength={500}
                  className="input"
                  value={limitReason}
                  onChange={(e) => setLimitReason(e.target.value)}
                  placeholder={t("مثال: اتفاقية توسع خاصة للربع الرابع", "e.g. Custom enterprise expansion agreement")}
                />
              </FormField>
            </div>
            <button type="submit" disabled={busy} className="btn-primary shrink-0">
              <Save className="w-4 h-4" />
              <span>{busy ? t("جارٍ الحفظ…", "Saving…") : t("حفظ حدود السعة", "Save Quota Overrides")}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: PLAN, CUSTOM DURATION & GRACE PERIOD */}
      {activeTab === "plan" && (
        <form
          onSubmit={(e) => void handleSavePlan(e)}
          className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-5 text-start"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {t("تخصيص الباقة، السعر المتفق عليه، وفترة السماح", "Plan Tier, Grandfathered Price & Grace Period")}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                "التخفيض الآمن (Safe Downgrade): تقليل الباقة لا يحذف أي موظف أو عميل أو منتج حالي مطلقًا، بل يطبق سقف الإضافة على السجلات الجديدة فقط.",
                "Safe Non-Destructive Downgrade: Lowering a plan never deletes existing staff, leads, customers, or products.",
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label={t("الباقة", "Plan")} htmlFor="cp-plan" required>
              <select
                id="cp-plan"
                className="input"
                value={planForm.plan_id}
                onChange={(e) => setPlanForm({ ...planForm, plan_id: e.target.value })}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name} ({p.code})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={t("دورة الفوترة", "Billing Cycle")} htmlFor="cp-cycle" required>
              <select
                id="cp-cycle"
                className="input"
                value={planForm.billing_cycle}
                onChange={(e) => setPlanForm({ ...planForm, billing_cycle: e.target.value })}
              >
                <option value="MONTHLY">{t("شهري (MONTHLY)", "Monthly")}</option>
                <option value="YEARLY">{t("سنوي (YEARLY)", "Yearly")}</option>
                <option value="CUSTOM">{t("مدة مخصصة (CUSTOM)", "Custom Duration")}</option>
                <option value="TRIAL">{t("تجريبي (TRIAL)", "Trial")}</option>
              </select>
            </FormField>

            <FormField label={t("حالة الاشتراك", "Subscription Status")} htmlFor="cp-status" required>
              <select
                id="cp-status"
                className="input"
                value={planForm.status}
                onChange={(e) => setPlanForm({ ...planForm, status: e.target.value })}
              >
                <option value="ACTIVE">{t("نشط (ACTIVE)", "Active")}</option>
                <option value="TRIAL">{t("تجريبي (TRIAL)", "Trial")}</option>
                <option value="GRACE">{t("فترة سماح قراءة فقط (GRACE)", "Grace (Read-Only)")}</option>
                <option value="PAST_DUE">{t("مستحق الدفع (PAST_DUE)", "Past Due")}</option>
                <option value="EXPIRED">{t("منتهي (EXPIRED)", "Expired")}</option>
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <FormField
              label={t("السعر المتفق عليه (Grandfathered)", "Agreed Price")}
              htmlFor="cp-price"
              helperText={t("اتركه فارغًا لاعتماد سعر الباقة", "Blank = use catalog price")}
            >
              <input
                id="cp-price"
                type="number"
                min="0"
                step="0.01"
                dir="ltr"
                className="input font-mono"
                value={planForm.agreed_price}
                onChange={(e) => setPlanForm({ ...planForm, agreed_price: e.target.value })}
              />
            </FormField>

            <FormField label={t("عدد أيام مخصص", "Custom Duration Days")} htmlFor="cp-days">
              <input
                id="cp-days"
                type="number"
                min="1"
                max="3650"
                dir="ltr"
                className="input font-mono"
                placeholder="30"
                value={planForm.duration_days}
                onChange={(e) => setPlanForm({ ...planForm, duration_days: e.target.value })}
              />
            </FormField>

            <FormField label={t("أو تاريخ انتهاء محدد", "Or Exact End Date")} htmlFor="cp-ends">
              <input
                id="cp-ends"
                type="date"
                dir="ltr"
                className="input"
                value={planForm.ends_at}
                onChange={(e) => setPlanForm({ ...planForm, ends_at: e.target.value })}
              />
            </FormField>

            <FormField label={t("أيام فترة السماح بعد الانتهاء", "Grace Period (Days)")} htmlFor="cp-grace">
              <input
                id="cp-grace"
                type="number"
                min="0"
                max="90"
                dir="ltr"
                className="input font-mono"
                value={planForm.grace_days}
                onChange={(e) => setPlanForm({ ...planForm, grace_days: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label={t("سبب التعديل / ملاحظات العقد", "Contract Reason / Notes")} htmlFor="cp-reason">
            <input
              id="cp-reason"
              maxLength={500}
              className="input"
              value={planForm.reason}
              onChange={(e) => setPlanForm({ ...planForm, reason: e.target.value })}
              placeholder={t("مثال: ترقية سنوية بسعر تفضيلي خاص", "e.g. Annual renewal with locked partner discount")}
            />
          </FormField>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button type="submit" disabled={busy} className="btn-primary">
              <Save className="w-4 h-4" />
              <span>{busy ? t("جارٍ الحفظ…", "Saving…") : t("تطبيق تعديلات الاشتراك", "Save Plan & Period")}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: FEATURE FLAGS OVERRIDE MATRIX */}
      {activeTab === "features" && (
        <form
          onSubmit={(e) => void handleSaveFeatures(e)}
          className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-5 text-start"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {t("مصفوفة تخصيص المزايا للشركة (Feature Overrides)", "Per-Tenant Feature Flag Override Matrix")}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                "افتح أو أغلق أي ميزة لهذه الشركة تحديدًا دون تغيير إعدادات الباقة العامة للشركات الأخرى.",
                "Enable or disable individual capabilities for this company without altering global plan defaults.",
              )}
            </p>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {Object.entries(FEATURE_LABELS).map(([key, labels]) => {
              const entry = features[key];
              const state = featureDraft[key] ?? "inherit";
              return (
                <div
                  key={key}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {ar ? labels.ar : labels.en}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                      <span className="font-mono">{key}</span>
                      <span>·</span>
                      <span>
                        {t("افتراضي الباقة:", "Plan default:")}{" "}
                        <strong>{entry?.plan_default ? t("مفعّل", "Enabled") : t("معطّل", "Disabled")}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1 shrink-0">
                    {(
                      [
                        { v: "inherit", label: t("وراثة الباقة", "Inherit Plan") },
                        { v: "true", label: t("تفعيل إجباري", "Force Enable") },
                        { v: "false", label: t("إيقاف إجباري", "Force Disable") },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.v}
                        type="button"
                        onClick={() => setFeatureDraft({ ...featureDraft, [key]: opt.v })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          state === opt.v
                            ? opt.v === "true"
                              ? "bg-emerald-600 text-white"
                              : opt.v === "false"
                                ? "bg-rose-600 text-white"
                                : "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3 pt-2">
            <div className="flex-1">
              <FormField label={t("سبب الاستثناء", "Override Reason")} htmlFor="feat-reason">
                <input
                  id="feat-reason"
                  maxLength={500}
                  className="input"
                  value={featureReason}
                  onChange={(e) => setFeatureReason(e.target.value)}
                  placeholder={t("مثال: تفعيل تجريبي لميزة تعدد المسارات", "e.g. Early access to multi-pipeline")}
                />
              </FormField>
            </div>
            <button type="submit" disabled={busy} className="btn-primary shrink-0">
              <Save className="w-4 h-4" />
              <span>{busy ? t("جارٍ الحفظ…", "Saving…") : t("حفظ استثناءات المزايا", "Save Feature Overrides")}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: DEMO SANDBOX CONVERT */}
      {activeTab === "demo" && company.is_demo && (
        <form
          onSubmit={(e) => void handleConvertDemo(e)}
          className="bg-white rounded-2xl border border-violet-200 p-6 shadow-sm space-y-5 text-start"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {t("تحويل البيئة التجريبية إلى اشتراك شركة فعلية", "Convert Demo Sandbox to Live Paid Company")}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                "يزيل وسم الديمو ويفعّل الاشتراك الرسمي مع خيار مسح البيانات التجريبية للبدء على نظافة.",
                "Removes sandbox mode, activates a paid subscription, and optionally wipes sample CRM records.",
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormField label={t("الباقة المعتمدة", "Paid Plan")} htmlFor="cv-plan" required>
              <select
                id="cv-plan"
                className="input"
                value={convertForm.plan_id}
                onChange={(e) => setConvertForm({ ...convertForm, plan_id: e.target.value })}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name} ({p.code})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={t("الدورة", "Billing Cycle")} htmlFor="cv-cycle">
              <select
                id="cv-cycle"
                className="input"
                value={convertForm.billing_cycle}
                onChange={(e) => setConvertForm({ ...convertForm, billing_cycle: e.target.value })}
              >
                <option value="MONTHLY">{t("شهري", "Monthly")}</option>
                <option value="YEARLY">{t("سنوي", "Yearly")}</option>
                <option value="CUSTOM">{t("مخصص", "Custom")}</option>
              </select>
            </FormField>

            <FormField label={t("المدة بالأيام", "Duration Days")} htmlFor="cv-days">
              <input
                id="cv-days"
                type="number"
                min="1"
                dir="ltr"
                className="input font-mono"
                value={convertForm.duration_days}
                onChange={(e) => setConvertForm({ ...convertForm, duration_days: e.target.value })}
              />
            </FormField>

            <FormField label={t("السعر المتفق عليه", "Agreed Price")} htmlFor="cv-price">
              <input
                id="cv-price"
                type="number"
                min="0"
                step="0.01"
                dir="ltr"
                className="input font-mono"
                placeholder={t("افتراضي الباقة", "Plan default")}
                value={convertForm.agreed_price}
                onChange={(e) => setConvertForm({ ...convertForm, agreed_price: e.target.value })}
              />
            </FormField>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={convertForm.clear_demo_data}
              onChange={(e) => setConvertForm({ ...convertForm, clear_demo_data: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>
              {t(
                "مسح جميع السجلات التجريبية (العملاء والصفقات والفواتير الوهمية) وتهيئة خط مبيعات نظيف للعمل الفعلي",
                "Wipe all sample demo CRM records and initialize a clean sales pipeline for live production use",
              )}
            </span>
          </label>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button type="submit" disabled={busy} className="btn-primary">
              <Rocket className="w-4 h-4" />
              <span>{busy ? t("جارٍ التحويل…", "Converting…") : t("تأكيد التحويل لحساب فعلي", "Confirm Live Conversion")}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
