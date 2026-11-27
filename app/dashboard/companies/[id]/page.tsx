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
  Lock,
  CalendarPlus,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatProviderError, providerGet, providerSend } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";
import { Modal } from "@/components/ui/Modal";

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
  const { locale } = useLanguage();
  const ar = locale === "ar";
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

  // Demo Lock & Extend Modals State
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [isExtendModalOpen, setIsExtendModalOpen] = useState(false);
  const [extendMode, setExtendMode] = useState<"days" | "date">("days");
  const [extendDays, setExtendDays] = useState("7");
  const [extendDate, setExtendDate] = useState("");
  const [extendReactivate, setExtendReactivate] = useState(true);
  const [extendReason, setExtendReason] = useState("");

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
      const msg = formatProviderError(caught, locale, {
        ar: "تعذر تحديث اشتراك الشركة.",
        en: "Unable to update subscription.",
      });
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
      const msg = formatProviderError(caught, locale, {
        ar: "تعذر تحديث المزايا.",
        en: "Unable to update feature flags.",
      });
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
      const msg = formatProviderError(caught, locale, {
        ar: "تعذر تحديث الحدود.",
        en: "Unable to update limits.",
      });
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
      toast.error(
        formatProviderError(caught, locale, {
          ar: "تعذر إعادة ضبط الديمو.",
          en: "Unable to reset demo sandbox.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleLockDemo(event: FormEvent) {
    event.preventDefault();
    if (!data?.company.is_demo || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await providerSend(`/api/v1/provider/companies/${id}/demo/lock`, "POST", {
        reason: lockReason.trim() || null,
      });
      const ok = t(
        "تم قفل البيئة التجريبية وإنهاء جميع الجلسات النشطة فورًا.",
        "Demo sandbox locked and all active sessions revoked immediately.",
      );
      setIsLockModalOpen(false);
      setLockReason("");
      setMessage(ok);
      toast.success(ok);
      await load();
    } catch (caught) {
      const msg = formatProviderError(caught, locale, {
        ar: "تعذر قفل البيئة التجريبية.",
        en: "Unable to lock demo sandbox.",
      });
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleExtendDemo(event: FormEvent) {
    event.preventDefault();
    if (!data?.company.is_demo || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload =
        extendMode === "date"
          ? {
              expires_at: extendDate,
              reactivate: extendReactivate,
              reason: extendReason.trim() || null,
            }
          : {
              add_days: Math.max(1, Math.min(90, Number.parseInt(extendDays || "7", 10) || 7)),
              reactivate: extendReactivate,
              reason: extendReason.trim() || null,
            };
      await providerSend(`/api/v1/provider/companies/${id}/demo/extend`, "POST", payload);
      const ok = t(
        "تم تمديد صلاحية البيئة التجريبية وتحديث حالتها بنجاح.",
        "Demo sandbox expiry extended and workspace state updated.",
      );
      setIsExtendModalOpen(false);
      setExtendReason("");
      setMessage(ok);
      toast.success(ok);
      await load();
    } catch (caught) {
      const msg = formatProviderError(caught, locale, {
        ar: "تعذر تمديد صلاحية البيئة التجريبية.",
        en: "Unable to extend demo sandbox.",
      });
      setError(msg);
      toast.error(msg);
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
      toast.error(
        formatProviderError(caught, locale, {
          ar: "تعذر تحويل الحساب.",
          en: "Unable to convert demo company.",
        }),
      );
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
  const demoRemainingMs = company.demo_expires_at
    ? new Date(company.demo_expires_at).getTime() - Date.now()
    : null;
  const isDemoExpired = Boolean(company.is_demo && demoRemainingMs !== null && demoRemainingMs <= 0);
  const isDemoLockedOrExpired = Boolean(
    company.is_demo && (company.status === "SUSPENDED" || isDemoExpired),
  );
  const demoDaysLeft =
    demoRemainingMs !== null && demoRemainingMs > 0 ? Math.ceil(demoRemainingMs / 86_400_000) : 0;

  return (
    <section className="space-y-6">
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
          <div className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={company.status} dot />
            {company.is_demo && (
              <StatusBadge
                variant="info"
                label={t(`بيئة ديمو (${company.demo_template ?? "general"})`, `Demo Sandbox (${company.demo_template ?? "general"})`)}
              />
            )}
            {company.is_demo && (isDemoLockedOrExpired ? (
              <StatusBadge
                variant="danger"
                label={company.status === "SUSPENDED" ? t("مقفلة / موقوفة", "Locked / Suspended") : t("منتهية الصلاحية", "Expired")}
              />
            ) : company.demo_expires_at ? (
              <StatusBadge
                variant={demoDaysLeft <= 2 ? "warning" : "info"}
                label={
                  demoDaysLeft <= 1
                    ? t("تنتهي خلال 24 ساعة", "< 1d left")
                    : t(`متبقي ${demoDaysLeft} يوم`, `${demoDaysLeft}d left`)
                }
              />
            ) : null)}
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

      {/* Demo Sandbox Quick Bar */}
      {company.is_demo && (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isDemoLockedOrExpired
              ? "border-rose-200 bg-rose-50/75"
              : "border-violet-200 bg-violet-50/70"
          }`}
        >
          <div className="flex items-start gap-3 text-start">
            {isDemoLockedOrExpired ? (
              <Lock className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            ) : (
              <FlaskConical className="w-5 h-5 text-violet-700 shrink-0 mt-0.5" />
            )}
            <div>
              <h3 className={`text-sm font-bold ${isDemoLockedOrExpired ? "text-rose-950" : "text-violet-950"}`}>
                {company.status === "SUSPENDED"
                  ? t("بيئة ديمو مقفلة / موقوفة — الدخول محجوب فورًا", "Demo Sandbox Locked / Suspended — Access Blocked")
                  : isDemoExpired
                    ? t("انتهت صلاحية بيئة الديمو — الدخول محجوب تلقائيًا", "Demo Sandbox Expired — Access Blocked Automatically")
                    : t("بيئة ديمو تفاعلية نشطة", "Interactive Demo Sandbox Environment")}
              </h3>
              <p className={`text-xs mt-0.5 flex flex-wrap items-center gap-2 ${isDemoLockedOrExpired ? "text-rose-800" : "text-violet-800"}`}>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {company.demo_expires_at
                    ? `${t("تاريخ الانتهاء:", "Expires on:")} ${new Date(company.demo_expires_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}`
                    : t("مساحة تجريبية معزولة عن مؤشرات الإيرادات", "Excluded from paid MRR metrics")}
                </span>
                {company.demo_expires_at && !isDemoExpired && company.status === "ACTIVE" && (
                  <span className="font-bold">
                    •{" "}
                    {demoDaysLeft <= 1
                      ? t("أقل من 24 ساعة متبقية", "Less than 24h left")
                      : t(`متبقي ${demoDaysLeft} يوم`, `${demoDaysLeft} day(s) left`)}
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {company.status !== "ARCHIVED" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setExtendMode("days");
                  setExtendDays("7");
                  setExtendDate(new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10));
                  setExtendReactivate(true);
                  setExtendReason("");
                  setIsExtendModalOpen(true);
                }}
                className="btn-outline btn-sm bg-white"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {isDemoLockedOrExpired
                    ? t("تمديد وإعادة فتح الديمو", "Extend & Reopen Demo")
                    : t("تمديد المدة", "Extend Demo")}
                </span>
              </button>
            )}
            {company.status !== "SUSPENDED" && company.status !== "ARCHIVED" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setLockReason("");
                  setIsLockModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{t("قفل وإيقاف الديمو فورًا", "Lock Demo Now")}</span>
              </button>
            )}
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

      {/* Lock Demo Immediately Modal */}
      <Modal
        isOpen={isLockModalOpen}
        onClose={() => !busy && setIsLockModalOpen(false)}
        title={t("قفل وإيقاف البيئة التجريبية فورًا", "Lock Demo Sandbox Immediately")}
        maxWidth="md"
        footer={
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setIsLockModalOpen(false)}
              className="btn-outline btn-sm"
            >
              {t("إلغاء", "Cancel")}
            </button>
            <button
              type="submit"
              form="lock-demo-form"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{busy ? t("جارٍ القفل…", "Locking…") : t("تأكيد القفل وإنهاء الجلسات", "Confirm Lock & Revoke Sessions")}</span>
            </button>
          </>
        }
      >
        <form id="lock-demo-form" onSubmit={(e) => void handleLockDemo(e)} className="space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-900">
            <p className="font-bold mb-1">
              {t(`سيتم إيقاف "${company.display_name}" فورًا`, `"${company.display_name}" will be locked immediately`)}
            </p>
            <p>
              {t(
                "سيتم تعليق حساب الديمو، إنهاء جميع الجلسات المفتوحة للموظفين فورًا، ومنع تسجيل الدخول حتى يتم التمديد أو التحويل لاشتراك مدفوع. جميع بيانات الديمو محفوظة ولن تُحذف.",
                "This suspends the demo tenant, revokes all active staff sessions immediately, and blocks sign-in until extended or converted to a paid plan. All data is safely preserved.",
              )}
            </p>
          </div>

          <FormField label={t("سبب القفل (اختياري لسجل التدقيق)", "Audit Reason (Optional)")} htmlFor="lock-demo-reason">
            <input
              id="lock-demo-reason"
              maxLength={500}
              className="input"
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder={t("مثال: انتهت جلسة العرض التجريبي مع العميل", "e.g. Prospect evaluation session completed")}
            />
          </FormField>
        </form>
      </Modal>

      {/* Extend / Reopen Demo Modal */}
      <Modal
        isOpen={isExtendModalOpen}
        onClose={() => !busy && setIsExtendModalOpen(false)}
        title={t("تمديد / إعادة فتح البيئة التجريبية", "Extend / Reopen Demo Sandbox")}
        maxWidth="md"
        footer={
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setIsExtendModalOpen(false)}
              className="btn-outline btn-sm"
            >
              {t("إلغاء", "Cancel")}
            </button>
            <button
              type="submit"
              form="extend-demo-form"
              disabled={busy || (extendMode === "date" && !extendDate)}
              className="btn-primary btn-sm"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{busy ? t("جارٍ التحديث…", "Updating…") : t("تأكيد التمديد", "Confirm Extension")}</span>
            </button>
          </>
        }
      >
        <form id="extend-demo-form" onSubmit={(e) => void handleExtendDemo(e)} className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setExtendMode("days")}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                extendMode === "days"
                  ? "border-[var(--primary)] bg-blue-50 text-[var(--primary)]"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {t("إضافة عدد أيام", "Add Days")}
            </button>
            <button
              type="button"
              onClick={() => setExtendMode("date")}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                extendMode === "date"
                  ? "border-[var(--primary)] bg-blue-50 text-[var(--primary)]"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {t("تحديد تاريخ انتهاء مخصص", "Pick Custom Date")}
            </button>
          </div>

          {extendMode === "days" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                {["3", "7", "14", "30"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setExtendDays(d)}
                    className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                      extendDays === d
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    +{d} {t("أيام", "d")}
                  </button>
                ))}
              </div>
              <FormField label={t("عدد الأيام (1 إلى 90)", "Days to Add (1–90)")} htmlFor="extend-days-input">
                <input
                  id="extend-days-input"
                  type="number"
                  min={1}
                  max={90}
                  dir="ltr"
                  className="input font-mono"
                  value={extendDays}
                  onChange={(e) => setExtendDays(e.target.value)}
                  required
                />
              </FormField>
            </div>
          ) : (
            <FormField label={t("تاريخ الانتهاء الجديد (UTC)", "New Expiry Date (UTC)")} htmlFor="extend-date-input" required>
              <input
                id="extend-date-input"
                type="date"
                dir="ltr"
                min={new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}
                className="input font-mono"
                value={extendDate}
                onChange={(e) => setExtendDate(e.target.value)}
                required
              />
            </FormField>
          )}

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={extendReactivate}
              onChange={(e) => setExtendReactivate(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>
              {t(
                "إعادة تفعيل الحساب والاشتراك تلقائيًا إذا كان موقوفًا أو منتهيًا",
                "Automatically reactivate tenant & trial subscription if currently suspended or expired",
              )}
            </span>
          </label>

          <FormField label={t("سبب التمديد (اختياري)", "Reason (Optional)")} htmlFor="extend-demo-reason">
            <input
              id="extend-demo-reason"
              maxLength={500}
              className="input"
              value={extendReason}
              onChange={(e) => setExtendReason(e.target.value)}
              placeholder={t("مثال: تمديد أسبوع إضافي بناءً على طلب فريق المبيعات", "e.g. Extended 7 days per sales review")}
            />
          </FormField>
        </form>
      </Modal>
    </section>
  );
}
