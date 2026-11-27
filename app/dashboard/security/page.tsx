"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Shield,
  ShieldCheck,
  ShieldOff,
  Building2,
  KeyRound,
  AlertTriangle,
  Save,
  RefreshCw,
  CheckCircle2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, type ApiError } from "@/lib/provider-api";
import {
  getProviderMfaAccountStatus,
  getProviderMfaPolicy,
  updateProviderMfaPolicy,
  verifyProviderStepUp,
  type MfaPolicyMode,
  type ProviderMfaAccountStatus,
  type ProviderMfaPolicySettings,
} from "@/lib/provider-mfa-settings";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";

type PolicyOption = {
  value: MfaPolicyMode;
  titleAr: string;
  titleEn: string;
  descPlatformAr: string;
  descPlatformEn: string;
  descTenantAr: string;
  descTenantEn: string;
  variant: "neutral" | "warning" | "success";
};

const POLICY_OPTIONS: PolicyOption[] = [
  {
    value: "disabled",
    titleAr: "معطّلة — إيقاف (Disabled — Off)",
    titleEn: "Disabled — Off",
    descPlatformAr:
      "يتم تسجيل دخول المشرفين مباشرة بكلمة المرور دون طلب إعداد أو إدخال رمز TOTP، وتعمل إجراءات التحقق المعزز بكلمة المرور فقط.",
    descPlatformEn:
      "Super Admins sign in directly with email and password without MFA enrollment or TOTP prompts; step-up actions confirm password only.",
    descTenantAr:
      "لا يُطلب التحقق الثنائي افتراضيًا لمستخدمي الشركات ما لم يتم تخصيص سياسة للشركة.",
    descTenantEn:
      "Two-factor authentication is off by default for company workspaces unless overridden per tenant.",
    variant: "neutral",
  },
  {
    value: "optional",
    titleAr: "اختيارية (Optional)",
    titleEn: "Optional",
    descPlatformAr:
      "يُسجّل المشرفون غير المفعّلين دخولهم بشكل طبيعي مع إمكانية التفعيل الاختياري، بينما يُطالب المشرفون المفعّلون برمز المصادقة.",
    descPlatformEn:
      "Admins with MFA enrolled verify TOTP; admins without MFA sign in normally and can enroll voluntarily from account settings.",
    descTenantAr:
      "يسمح لموظفي الشركات بتفعيل المصادقة الثنائية اختياريًا دون إلزامهم عند الدخول.",
    descTenantEn:
      "Company staff can optionally enable two-factor authentication without mandatory enforcement.",
    variant: "warning",
  },
  {
    value: "required",
    titleAr: "إلزامية (Required)",
    titleEn: "Required",
    descPlatformAr:
      "الوضع الصارم: يجب على جميع مشرفي المنصة إعداد تطبيق المصادقة وإدخال رمز TOTP عند الدخول وعند كل إجراء حساس.",
    descPlatformEn:
      "Strict mode: every Super Admin must enroll an authenticator app and verify TOTP on sign-in and every privileged step-up action.",
    descTenantAr:
      "اعتماد التحقق الثنائي الإلزامي كسياسة افتراضية للشركات التي ترث إعداد المنصة.",
    descTenantEn:
      "Enforce mandatory two-factor authentication by default for companies inheriting platform policy.",
    variant: "success",
  },
];

function policyLabel(mode: MfaPolicyMode, ar: boolean): string {
  if (mode === "disabled") return ar ? "معطّلة — إيقاف" : "Disabled — Off";
  if (mode === "optional") return ar ? "اختيارية" : "Optional";
  return ar ? "إلزامية" : "Required";
}

function policyVariant(mode: MfaPolicyMode): "neutral" | "warning" | "success" {
  if (mode === "disabled") return "neutral";
  if (mode === "optional") return "warning";
  return "success";
}

export default function SecurityPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState<ProviderMfaPolicySettings | null>(null);
  const [account, setAccount] = useState<ProviderMfaAccountStatus | null>(null);
  const [canManagePolicy, setCanManagePolicy] = useState(false);

  const [providerMode, setProviderMode] = useState<MfaPolicyMode>("required");
  const [tenantMode, setTenantMode] = useState<MfaPolicyMode>("disabled");

  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [stepUpPassword, setStepUpPassword] = useState("");
  const [stepUpCode, setStepUpCode] = useState("");
  const [stepUpError, setStepUpError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [policyData, accountData, authData] = await Promise.all([
        getProviderMfaPolicy(),
        getProviderMfaAccountStatus(),
        providerGet<{ data: { capabilities?: string[] } }>("/api/v1/super/auth/authorization"),
      ]);
      setSettings(policyData);
      setAccount(accountData);
      setProviderMode(policyData.stored_provider_mfa_policy);
      setTenantMode(policyData.default_tenant_mfa_policy);
      const caps = authData.data.capabilities ?? [];
      setCanManagePolicy(caps.includes("provider.root") || caps.includes("provider.team.manage"));
    } catch (caught) {
      const apiErr = caught as Partial<ApiError>;
      setError(
        apiErr.message ||
          (ar
            ? "تعذر تحميل إعدادات الأمان وسياسة المصادقة الثنائية."
            : "Unable to load security and MFA policy settings."),
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasChanges =
    settings !== null &&
    (providerMode !== settings.stored_provider_mfa_policy ||
      tenantMode !== settings.default_tenant_mfa_policy);

  const isDowngradingPlatform =
    settings !== null &&
    ((settings.stored_provider_mfa_policy === "required" && providerMode !== "required") ||
      (settings.stored_provider_mfa_policy === "optional" && providerMode === "disabled"));

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!canManagePolicy || saving || !hasChanges) return;
    setStepUpPassword("");
    setStepUpCode("");
    setStepUpError("");
    setStepUpOpen(true);
  }

  async function confirmStepUpAndSave(event: React.FormEvent) {
    event.preventDefault();
    if (!canManagePolicy || saving) return;
    setSaving(true);
    setStepUpError("");
    try {
      await verifyProviderStepUp(stepUpPassword, stepUpCode);
      const updated = await updateProviderMfaPolicy(providerMode, tenantMode);
      setSettings(updated);
      setProviderMode(updated.stored_provider_mfa_policy);
      setTenantMode(updated.default_tenant_mfa_policy);
      const refreshedAccount = await getProviderMfaAccountStatus().catch(() => null);
      if (refreshedAccount) setAccount(refreshedAccount);
      setStepUpPassword("");
      setStepUpCode("");
      setStepUpOpen(false);
      toast.success(
        ar
          ? "تم التحقق المعزز وحفظ سياسة المصادقة الثنائية وتسجيلها في سجل التدقيق."
          : "Step-up verified; MFA policy updated and recorded in the security audit log.",
      );
    } catch (caught) {
      const apiErr = caught as Partial<ApiError>;
      const msg =
        apiErr.message ||
        (ar
          ? "فشل التحقق المعزز أو حفظ سياسة المصادقة الثنائية."
          : "Step-up verification or MFA policy update failed.");
      setStepUpError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Shield className="h-5 w-5" />}
        title={ar ? "الأمان وسياسة المصادقة الثنائية (MFA)" : "Security & MFA Policy"}
        subtitle={
          ar
            ? "تحكم مركزي في تفعيل أو إيقاف المصادقة الثنائية لمشرفي المنصة والسياسة الافتراضية للشركات مع توثيق كامل في سجل التدقيق."
            : "Centrally toggle platform Super Admin MFA enforcement and default company workspace MFA policy with full audit logging."
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading || saving}
              className="btn-outline"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span>{ar ? "تحديث" : "Refresh"}</span>
            </button>
            <Link href="/dashboard/security/mfa" className="btn-outline">
              <KeyRound className="h-4 w-4" />
              <span>{ar ? "إعداد تطبيق المصادقة لحسابي" : "My Authenticator Setup"}</span>
            </Link>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="stat-card h-28 animate-pulse bg-white" />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl border border-slate-100 bg-white p-6" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label={ar ? "سياسة MFA للمنصة (الفعّالة)" : "Effective Platform MFA"}
              value={
                settings ? policyLabel(settings.provider_mfa_policy, ar) : "—"
              }
              tone={
                settings?.provider_mfa_policy === "disabled"
                  ? "slate"
                  : settings?.provider_mfa_policy === "optional"
                    ? "amber"
                    : "emerald"
              }
              icon={
                settings?.provider_mfa_policy === "disabled" ? (
                  <ShieldOff className="h-5 w-5" />
                ) : (
                  <ShieldCheck className="h-5 w-5" />
                )
              }
              badge={
                settings && (
                  <StatusBadge
                    variant={policyVariant(settings.provider_mfa_policy)}
                    label={settings.provider_mfa_policy.toUpperCase()}
                    dot
                  />
                )
              }
              subtitle={
                settings?.is_env_overridden
                  ? ar
                    ? "مُقيّدة حاليًا عبر متغير البيئة PROVIDER_MFA_POLICY"
                    : "Overridden via PROVIDER_MFA_POLICY env variable"
                  : ar
                    ? "تُطبّق فورًا على تسجيل الدخول والتحقق المعزز"
                    : "Applied immediately to login and step-up checks"
              }
            />

            <StatCard
              label={ar ? "السياسة الافتراضية للشركات" : "Default Company MFA"}
              value={
                settings ? policyLabel(settings.default_tenant_mfa_policy, ar) : "—"
              }
              tone="blue"
              icon={<Building2 className="h-5 w-5" />}
              badge={
                settings && (
                  <StatusBadge
                    variant={policyVariant(settings.default_tenant_mfa_policy)}
                    label={settings.default_tenant_mfa_policy.toUpperCase()}
                    dot
                  />
                )
              }
              subtitle={
                ar
                  ? "تُورث للشركات التي لم يُحدد لها استثناء خاص"
                  : "Inherited by workspaces with null tenant override"
              }
            />

            <StatCard
              label={ar ? "حالة حسابك الحالي" : "Your Authenticator Factor"}
              value={
                account?.state === "ENROLLED"
                  ? ar
                    ? "مفعّل"
                    : "Enrolled"
                  : ar
                    ? "غير مفعّل"
                    : "Not Enrolled"
              }
              tone={account?.state === "ENROLLED" ? "emerald" : "slate"}
              icon={<KeyRound className="h-5 w-5" />}
              badge={
                account && (
                  <StatusBadge
                    status={account.state}
                    label={
                      account.state === "ENROLLED"
                        ? ar
                          ? "مربوط"
                          : "Active"
                        : ar
                          ? "بدون عامل"
                          : "Unenrolled"
                    }
                    dot
                  />
                )
              }
              subtitle={
                account?.step_up_requires_totp
                  ? ar
                    ? "يتطلب التحقق المعزز كلمة المرور + رمز TOTP"
                    : "Step-up requires password + TOTP code"
                  : ar
                    ? "يتطلب التحقق المعزز كلمة المرور فقط حاليًا"
                    : "Step-up currently requires password only"
              }
            />
          </div>

          {settings?.is_env_overridden && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-1 text-start">
                <p className="font-bold">
                  {ar
                    ? `تجاوز الطوارئ عبر البيئة نشط (PROVIDER_MFA_POLICY=${settings.env_override})`
                    : `Emergency Environment Override Active (PROVIDER_MFA_POLICY=${settings.env_override})`}
                </p>
                <p className="text-xs text-amber-800">
                  {ar
                    ? "تُطبّق المنصة حاليًا القيمة المحددة في ملف البيئة للطوارئ. يمكنك تحديث القيمة المحفوظة في قاعدة البيانات أدناه، وستصبح فعّالة فور إزالة متغير الطوارئ."
                    : "The platform is enforcing the environment variable override for emergency recovery. Saving below updates the database policy, which takes effect once PROVIDER_MFA_POLICY is cleared."}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/50 p-4 text-xs text-slate-700 text-start">
              <p className="leading-relaxed">
                {ar
                  ? "تنبيه معماري: السياسة أدناه تتحكم في إلزامية المصادقة الثنائية على مستوى المنصة دون مسح مفاتيح المشرفين. لتعطيل مفتاحك الشخصي ومسحه نهائياً أو تدويره بمسح رمز QR جديد، استخدم صفحة إعداد تطبيق المصادقة."
                  : "Architecture note: The policy below governs platform-wide enforcement without wiping individual keys. To disable & wipe your personal key or rotate to a new QR code, open My Authenticator Setup."}
              </p>
              <Link href="/dashboard/security/mfa" className="btn-outline btn-sm shrink-0">
                <KeyRound className="h-3.5 w-3.5" />
                <span>{ar ? "إدارة مفتاحي الشخصي" : "Manage My 2FA"}</span>
              </Link>
            </div>

            {/* Platform MFA Policy Card */}
            <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4 text-start">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {ar
                      ? "1. سياسة المصادقة الثنائية لإدارة المنصة (Super Admin)"
                      : "1. Platform Super Admin MFA Policy"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ar
                      ? "تتحكم في اشتراط تطبيق المصادقة (TOTP) عند دخول مشرفي المنصة وتنفيذ العمليات الحساسة."
                      : "Controls whether authenticator TOTP is enforced during Super Admin sign-in and step-up confirmation."}
                  </p>
                </div>
                <StatusBadge
                  variant={policyVariant(providerMode)}
                  label={policyLabel(providerMode, ar)}
                  dot
                />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {POLICY_OPTIONS.map((opt) => {
                  const selected = providerMode === opt.value;
                  return (
                    <label
                      key={`provider-${opt.value}`}
                      className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-start transition-all ${
                        selected
                          ? "border-[var(--primary)] bg-blue-50/40 ring-2 ring-[var(--primary)]/15"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                      } ${!canManagePolicy ? "cursor-not-allowed opacity-70" : ""}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="provider_mfa_policy"
                              value={opt.value}
                              checked={selected}
                              disabled={!canManagePolicy || saving}
                              onChange={() => setProviderMode(opt.value)}
                              className="h-4 w-4 accent-[var(--primary)]"
                            />
                            <span className="text-sm font-bold text-slate-900">
                              {ar ? opt.titleAr : opt.titleEn}
                            </span>
                          </div>
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600">
                          {ar ? opt.descPlatformAr : opt.descPlatformEn}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Default Tenant MFA Policy Card (Guarded pending Wave 11D-C Tenant 2FA) */}
            <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4 text-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      {ar
                        ? "2. السياسة الافتراضية للشركات (Default Company MFA Policy)"
                        : "2. Default Company Workspace MFA Policy"}
                    </h2>
                    <StatusBadge
                      variant="warning"
                      label={ar ? "قيد الإطلاق — Wave 11D-C" : "Pending Tenant 2FA (Wave 11D-C)"}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {ar
                      ? "بوابة التحقق الثنائي لموظفي الشركات قيد الإعداد للمرحلة القادمة (Wave 11D-C). تم تقييد خيار «إلزامية» مؤقتاً حتى تكتمل واجهات تفعيل 2FA في لوحة الشركات."
                      : "Company staff 2FA enrollment and login enforcement ship in Wave 11D-C. Mandatory enforcement ('Required') is guarded until company workspace 2FA screens are live."}
                  </p>
                </div>
                <StatusBadge
                  variant={policyVariant(tenantMode)}
                  label={policyLabel(tenantMode, ar)}
                  dot
                />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {POLICY_OPTIONS.map((opt) => {
                  const selected = tenantMode === opt.value;
                  const optionBlocked = opt.value === "required";
                  return (
                    <label
                      key={`tenant-${opt.value}`}
                      className={`relative flex flex-col justify-between rounded-2xl border p-4 text-start transition-all ${
                        selected
                          ? "border-[var(--primary)] bg-blue-50/40 ring-2 ring-[var(--primary)]/15"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                      } ${!canManagePolicy || optionBlocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="default_tenant_mfa_policy"
                              value={opt.value}
                              checked={selected}
                              disabled={!canManagePolicy || saving || optionBlocked}
                              onChange={() => setTenantMode(opt.value)}
                              className="h-4 w-4 accent-[var(--primary)]"
                            />
                            <span className="text-sm font-bold text-slate-900">
                              {ar ? opt.titleAr : opt.titleEn}
                            </span>
                          </div>
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600">
                          {optionBlocked
                            ? ar
                              ? "يتاح فور إطلاق مصادقة موظفي الشركات (Wave 11D-C) لضمان عدم وجود سياسة إلزامية بلا إنفاذ فعلي."
                              : "Unlocks once Company Staff 2FA ships in Wave 11D-C so 'Required' is never shown without live enforcement."
                            : ar
                              ? opt.descTenantAr
                              : opt.descTenantEn}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Footer Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="text-xs text-slate-500 text-start">
                {settings?.updated_at ? (
                  <span>
                    {ar ? "آخر تحديث مسجّل: " : "Last policy update: "}
                    <span dir="ltr" className="font-mono font-semibold text-slate-700">
                      {new Date(settings.updated_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                    </span>
                  </span>
                ) : (
                  <span>
                    {ar
                      ? "تُسجّل جميع تعديلات السياسة في سجل تدقيق أمان المنصة."
                      : "Every policy change is recorded in the platform security audit log."}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-end gap-3">
                {!canManagePolicy ? (
                  <span className="text-xs font-medium text-amber-700">
                    {ar
                      ? "للعرض فقط — تتطلب صلاحية إدارة فريق/جذر المنصة لتعديل السياسة."
                      : "Read-only — requires root or team management capability to modify."}
                  </span>
                ) : (
                  <button
                    type="submit"
                    disabled={saving || !hasChanges}
                    className="btn-primary"
                  >
                    <Save className="h-4 w-4" />
                    <span>
                      {saving
                        ? ar
                          ? "جارٍ الحفظ…"
                          : "Saving Policy…"
                        : ar
                          ? "حفظ وتطبيق السياسة"
                          : "Save MFA Policy"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </form>

          {stepUpOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 text-start"
              dir={ar ? "rtl" : "ltr"}
            >
              <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Shield className="h-4 w-4 text-[var(--primary)]" />
                    <span>{ar ? "تحقق أمني معزز قبل حفظ السياسة" : "Step-Up Verification Required"}</span>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setStepUpOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={(e) => void confirmStepUpAndSave(e)} className="p-5 space-y-4">
                  {isDowngradingPlatform && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 leading-relaxed">
                      {ar
                        ? "تنبيه أمني: أنت على وشك تخفيض مستوى إلزامية المصادقة الثنائية لإدارة المنصة. سيتم توثيق هذا التغيير في سجل التدقيق."
                        : "Security Warning: You are downgrading platform-wide Super Admin MFA enforcement. This change is permanently audited."}
                    </div>
                  )}

                  {stepUpError && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                      {stepUpError}
                    </div>
                  )}

                  <FormField label={ar ? "كلمة المرور الحالية" : "Current Password"} htmlFor="policy-stepup-pass" required>
                    <input
                      id="policy-stepup-pass"
                      type="password"
                      dir="ltr"
                      autoComplete="current-password"
                      required
                      className="input"
                      value={stepUpPassword}
                      onChange={(e) => setStepUpPassword(e.target.value)}
                    />
                  </FormField>

                  {account?.step_up_requires_totp && (
                    <FormField
                      label={ar ? "رمز تطبيق المصادقة (6 أرقام)" : "6-Digit Authenticator Code"}
                      htmlFor="policy-stepup-code"
                      required
                    >
                      <input
                        id="policy-stepup-code"
                        dir="ltr"
                        className="input font-mono tracking-widest"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        required
                        value={stepUpCode}
                        onChange={(e) => setStepUpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      />
                    </FormField>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setStepUpOpen(false)}
                      className="btn-outline"
                    >
                      {ar ? "إلغاء" : "Cancel"}
                    </button>
                    <button type="submit" disabled={saving} className="btn-primary">
                      <Save className="h-4 w-4" />
                      <span>
                        {saving
                          ? ar
                            ? "جارٍ التحقق والحفظ..."
                            : "Verifying & Saving..."
                          : ar
                            ? "تأكيد وحفظ السياسة"
                            : "Verify & Save Policy"}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
