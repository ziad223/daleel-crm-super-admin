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
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, type ApiError } from "@/lib/provider-api";
import {
  getProviderMfaAccountStatus,
  getProviderMfaPolicy,
  updateProviderMfaPolicy,
  type MfaPolicyMode,
  type ProviderMfaAccountStatus,
  type ProviderMfaPolicySettings,
} from "@/lib/provider-mfa-settings";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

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

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!canManagePolicy || saving) return;
    setSaving(true);
    try {
      const updated = await updateProviderMfaPolicy(providerMode, tenantMode);
      setSettings(updated);
      setProviderMode(updated.stored_provider_mfa_policy);
      setTenantMode(updated.default_tenant_mfa_policy);
      const refreshedAccount = await getProviderMfaAccountStatus().catch(() => null);
      if (refreshedAccount) setAccount(refreshedAccount);
      toast.success(
        ar
          ? "تم حفظ وتحديث سياسة المصادقة الثنائية وتسجيلها في سجل التدقيق."
          : "MFA policy updated and recorded in the security audit log.",
      );
    } catch (caught) {
      const apiErr = caught as Partial<ApiError>;
      toast.error(
        apiErr.message ||
          (ar ? "تعذر حفظ سياسة المصادقة الثنائية." : "Failed to update MFA policy."),
      );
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

          <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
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

            {/* Default Tenant MFA Policy Card */}
            <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4 text-start">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {ar
                      ? "2. السياسة الافتراضية للشركات (Default Company MFA Policy)"
                      : "2. Default Company Workspace MFA Policy"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ar
                      ? "تُحدد الإعداد الافتراضي لجميع مساحات عمل الشركات المشتركة التي ترث سياسة المنصة."
                      : "Defines the baseline MFA policy inherited by tenant workspaces unless overridden per company."}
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
                  return (
                    <label
                      key={`tenant-${opt.value}`}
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
                              name="default_tenant_mfa_policy"
                              value={opt.value}
                              checked={selected}
                              disabled={!canManagePolicy || saving}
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
                          {ar ? opt.descTenantAr : opt.descTenantEn}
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
        </>
      )}
    </div>
  );
}
