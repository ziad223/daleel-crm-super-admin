"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Sparkles,
  X,
  Copy,
  Check,
  ExternalLink,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { FormField } from "@/components/ui/FormField";
import { StatusBadge } from "@/components/ui/StatusBadge";

type PlanOption = {
  id: string;
  code: string;
  display_name: string;
  is_active?: boolean;
};

type CreatedDemoResult = {
  tenant_id: string;
  slug: string;
  hostname: string;
  login_url: string;
  admin_email: string;
  is_demo: boolean;
  demo_template: string | null;
  ends_at: string;
};

interface DemoSandboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

function generateStrongPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint8Array(14);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  }
  let out = "Dl!";
  for (let i = 0; i < bytes.length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export default function DemoSandboxModal({
  isOpen,
  onClose,
  onCreated,
}: DemoSandboxModalProps) {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = (arabic: string, english: string) => (ar ? arabic : english);

  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [isDemo, setIsDemo] = useState(true);
  const [template, setTemplate] = useState<"general" | "real_estate" | "trading" | "services">("general");
  const [demoLocale, setDemoLocale] = useState<"ar" | "en">(ar ? "ar" : "en");
  const [durationDays, setDurationDays] = useState<number>(7);
  const [planId, setPlanId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState(() => generateStrongPassword());

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedDemoResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setCreated(null);
    setCopied(false);
    setAdminPassword(generateStrongPassword());
    void providerGet<{ data: PlanOption[] }>("/api/v1/provider/plans")
      .then((res) => {
        const list = res.data ?? [];
        setPlans(list);
        const preferred = list.find((p) => p.code === "pro") ?? list[0];
        if (preferred) setPlanId(preferred.id);
      })
      .catch(() => undefined);
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await providerSend<{ data: CreatedDemoResult }>(
        "/api/v1/provider/companies/demo",
        "POST",
        {
          display_name: displayName.trim(),
          slug: slug.trim().toLowerCase(),
          timezone: "Asia/Riyadh",
          admin_name: adminName.trim(),
          admin_email: adminEmail.trim().toLowerCase(),
          admin_password: adminPassword,
          plan_id: planId || null,
          duration_days: durationDays,
          is_demo: isDemo,
          demo_template: isDemo ? template : null,
          demo_locale: demoLocale,
        },
      );
      setCreated(res.data);
      toast.success(
        isDemo
          ? t("تم إنشاء البيئة التجريبية التفاعلية وتجهيز البيانات بنجاح.", "Interactive Demo Sandbox created with sample CRM data.")
          : t("تم إنشاء مساحة الفترة التجريبية بنجاح.", "Trial workspace provisioned successfully."),
      );
      window.dispatchEvent(new Event("daleel-companies-refresh"));
      onCreated?.();
    } catch (caught) {
      const err = caught as ApiError;
      const msg =
        err.message ||
        t("تعذر إنشاء المساحة التجريبية. تحقق من النطاق والبيانات.", "Unable to provision demo/trial workspace.");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function copySummary() {
    if (!created) return;
    const summary = [
      `${t("الشركة", "Workspace")}: ${displayName}`,
      `${t("رابط الدخول", "Login URL")}: ${created.login_url}`,
      `${t("البريد الإلكتروني", "Email")}: ${created.admin_email}`,
      `${t("كلمة المرور", "Password")}: ${adminPassword}`,
      `${t("صالحة حتى", "Valid Until")}: ${new Date(created.ends_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      toast.success(t("تم نسخ بيانات الدخول الجاهزة للمشاركة.", "Login credentials copied to clipboard."));
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(t("تعذر النسخ التلقائي.", "Unable to copy automatically."));
    }
  }

  function closeAndReset() {
    if (busy) return;
    setDisplayName("");
    setSlug("");
    setSlugTouched(false);
    setAdminName("");
    setAdminEmail("");
    setCreated(null);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-start">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {t("إنشاء حساب تجريبي / بيئة ديمو تفاعلية", "Provision Trial or Interactive Demo Sandbox")}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  "تفعيل فوري لبيانات الدخول مع إمكانية تعبئة بيانات CRM واقعية قابلة للتجربة.",
                  "Instant login credentials with optional industry-tailored sample CRM records.",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAndReset}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {created ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-bold text-emerald-950 text-sm">
                    {created.is_demo
                      ? t("البيئة التجريبية التفاعلية جاهزة للمشاركة فورًا!", "Interactive Demo Sandbox is live and ready to share!")
                      : t("تم تفعيل حساب الفترة التجريبية بنجاح!", "Trial workspace is active and ready!")}
                  </h3>
                  <p className="text-xs text-emerald-800">
                    {t(
                      "يمكن للعميل تسجيل الدخول مباشرة بالبيانات أدناه دون خطوات تفعيل معقدة.",
                      "The prospect can sign in immediately using the credentials below.",
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                  <span className="font-bold text-slate-800">{displayName}</span>
                  <StatusBadge
                    variant={created.is_demo ? "info" : "warning"}
                    label={
                      created.is_demo
                        ? t(`بيئة ديمو (${created.demo_template})`, `Demo Sandbox (${created.demo_template})`)
                        : t("فترة تجريبية (Trial)", "Live Trial")
                    }
                    dot
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-slate-500 font-semibold">{t("رابط الدخول المباشر", "Workspace Login URL")}</span>
                    <a
                      href={created.login_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="font-mono font-bold text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                    >
                      {created.login_url}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-slate-500 font-semibold">{t("البريد الإلكتروني للمدير", "Admin Email")}</span>
                    <span dir="ltr" className="font-mono font-bold text-slate-900">
                      {created.admin_email}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-slate-500 font-semibold">{t("كلمة المرور", "Password")}</span>
                    <span dir="ltr" className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {adminPassword}
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-slate-500 font-semibold">{t("تاريخ انتهاء الصلاحية", "Expires At")}</span>
                    <span className="font-semibold text-slate-800">
                      {new Date(created.ends_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button type="button" onClick={() => void copySummary()} className="btn-outline">
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? t("تم النسخ!", "Copied!") : t("نسخ بيانات الدخول", "Copy Credentials")}</span>
                </button>
                <button type="button" onClick={closeAndReset} className="btn-primary">
                  {t("إغلاق", "Done")}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Mode Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsDemo(true)}
                  className={`rounded-xl border p-3.5 text-start transition-all ${
                    isDemo
                      ? "border-violet-500 bg-violet-50/60 ring-2 ring-violet-500/20"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    <span>{t("ديمو تفاعلي ببيانات جاهزة", "Interactive Demo Sandbox")}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {t(
                      "يُنشئ عملاء وصفقات ومنتجات وفواتير تجريبية قابلة للتعديل وإعادة الضبط.",
                      "Pre-populated with editable sample leads, deals, quotes, invoices & products.",
                    )}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDemo(false)}
                  className={`rounded-xl border p-3.5 text-start transition-all ${
                    !isDemo
                      ? "border-blue-600 bg-blue-50/60 ring-2 ring-blue-600/20"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <span>{t("فترة تجريبية نظيفة (Real Trial)", "Clean Free Trial")}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {t(
                      "مساحة عمل حقيقية فارغة وجاهزة ليدخل العميل بياناته الفعلية خلال فترة التجربة.",
                      "Clean workspace with zero sample data so the prospect can test with real records.",
                    )}
                  </p>
                </button>
              </div>

              {isDemo && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-violet-100 bg-violet-50/30 p-3.5">
                  <FormField label={t("قالب النشاط التجاري", "Industry Template")} htmlFor="demo-tpl">
                    <select
                      id="demo-tpl"
                      className="input bg-white"
                      value={template}
                      onChange={(e) =>
                        setTemplate(e.target.value as "general" | "real_estate" | "trading" | "services")
                      }
                    >
                      <option value="general">{t("أعمال وشركات عامة (B2B)", "General B2B & SaaS")}</option>
                      <option value="real_estate">{t("تطوير وتسويق عقاري", "Real Estate & Property")}</option>
                      <option value="trading">{t("تجارة وتوريدات", "Trading & Distribution")}</option>
                      <option value="services">{t("استشارات وخدمات مهنية", "Consulting & Services")}</option>
                    </select>
                  </FormField>

                  <FormField label={t("لغة البيانات التجريبية", "Sample Data Language")} htmlFor="demo-loc">
                    <select
                      id="demo-loc"
                      className="input bg-white"
                      value={demoLocale}
                      onChange={(e) => setDemoLocale(e.target.value as "ar" | "en")}
                    >
                      <option value="ar">{t("العربية (RTL)", "Arabic")}</option>
                      <option value="en">{t("الإنجليزية (LTR)", "English")}</option>
                    </select>
                  </FormField>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label={t("اسم الشركة / الجهة", "Company Display Name")} htmlFor="demo-name" required>
                  <input
                    id="demo-name"
                    required
                    maxLength={160}
                    className="input"
                    value={displayName}
                    onChange={(e) => {
                      const v = e.target.value;
                      setDisplayName(v);
                      if (!slugTouched) setSlug(slugify(v) || `demo-${Math.floor(100 + Math.random() * 900)}`);
                    }}
                    placeholder={t("مثال: شركة الرؤية العقارية (ديمو)", "e.g. Acme Realty Demo")}
                  />
                </FormField>

                <FormField label={t("النطاق الفرعي (Subdomain)", "Subdomain Slug")} htmlFor="demo-slug" required>
                  <input
                    id="demo-slug"
                    required
                    maxLength={60}
                    dir="ltr"
                    className="input font-mono"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="acme-demo"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label={t("الباقة المطبقة للتجربة", "Assigned Plan Tier")} htmlFor="demo-plan" required>
                  <select
                    id="demo-plan"
                    className="input"
                    value={planId}
                    onChange={(e) => setPlanId(e.target.value)}
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name} ({p.code})
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label={t("مدة الصلاحية (بالأيام)", "Duration (Days)")} htmlFor="demo-days" required>
                  <div className="flex items-center gap-1.5">
                    {[3, 7, 14, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDurationDays(d)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold border ${
                          durationDays === d
                            ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                    <input
                      id="demo-days"
                      type="number"
                      min={1}
                      max={365}
                      dir="ltr"
                      className="input py-1.5 text-center font-mono w-20"
                      value={durationDays}
                      onChange={(e) => setDurationDays(Math.max(1, Number.parseInt(e.target.value || "7", 10)))}
                    />
                  </div>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label={t("اسم مدير الحساب", "Admin Full Name")} htmlFor="demo-admin-name" required>
                  <input
                    id="demo-admin-name"
                    required
                    maxLength={160}
                    className="input"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder={t("مثال: مدير النظام التجريبي", "e.g. Demo Administrator")}
                  />
                </FormField>

                <FormField label={t("البريد الإلكتروني للدخول", "Admin Login Email")} htmlFor="demo-admin-email" required>
                  <input
                    id="demo-admin-email"
                    required
                    type="email"
                    dir="ltr"
                    className="input font-mono"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="demo@prospect.com"
                  />
                </FormField>
              </div>

              <FormField label={t("كلمة المرور الجاهزة للدخول", "Ready-to-Use Password")} htmlFor="demo-admin-pass" required>
                <div className="flex items-center gap-2">
                  <input
                    id="demo-admin-pass"
                    required
                    minLength={10}
                    dir="ltr"
                    className="input font-mono flex-1"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setAdminPassword(generateStrongPassword())}
                    className="btn-outline shrink-0"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{t("توليد", "Generate")}</span>
                  </button>
                </div>
              </FormField>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button type="button" disabled={busy} onClick={closeAndReset} className="btn-outline">
                  {t("إلغاء", "Cancel")}
                </button>
                <button type="submit" disabled={busy} className="btn-primary">
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {busy
                      ? t("جارٍ الإنشاء والتجهيز…", "Provisioning…")
                      : isDemo
                        ? t("إنشاء بيئة الديمو التفاعلية", "Launch Demo Sandbox")
                        : t("إنشاء حساب التجربة", "Start Free Trial")}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
