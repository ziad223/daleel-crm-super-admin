"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Building2,
  X,
  Globe,
  User,
  Mail,
  Lock,
  Shield,
  Plus,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useData } from "@/lib/context/DataContext";
import { ensureProviderCsrf, providerGet } from "@/lib/provider-api";

type ErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string[]>;
  };
};

const TIMEZONES = [
  "Africa/Cairo",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Kuwait",
  "Asia/Qatar",
  "Asia/Amman",
  "Europe/London",
  "UTC",
];

export default function CoreCompanyModal() {
  const { showAddCompanyModal, setShowAddCompanyModal } = useData();
  const { locale } = useLanguage();
  const ar = locale === "ar";

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [timezone, setTimezone] = useState("Africa/Cairo");
  const [admin, setAdmin] = useState("");
  const [email, setEmail] = useState("");
  const [initial, setInitial] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [requiresTotp, setRequiresTotp] = useState(true);

  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"error" | "success" | "">("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [unsettled, setUnsettled] = useState(false);
  const attempt = useRef<string | null>(null);

  useEffect(() => {
    if (!showAddCompanyModal) return;
    void providerGet<{ data: { step_up_requires_totp?: boolean } }>("/api/v1/super/auth/me")
      .then((res) => {
        if (typeof res.data.step_up_requires_totp === "boolean") {
          setRequiresTotp(res.data.step_up_requires_totp);
        }
      })
      .catch(() => {
        /* keep strict default */
      });
  }, [showAddCompanyModal]);

  if (!showAddCompanyModal) return null;

  function statusMessage(status: number, fallbackMsg?: string): string {
    const messages: Record<number, [string, string]> = {
      400: [
        "الطلب غير صالح. تحقق من البيانات المدخلة.",
        "Invalid request. Please review the submitted fields.",
      ],
      401: [
        "انتهت الجلسة أو فشل التحقق من كلمة مرور المنصة أو رمز المصادقة.",
        "Session expired or step-up password / TOTP verification failed.",
      ],
      403: [
        "لا تملك صلاحية إنشاء شركة أو انتهت نافذة التحقق المعزز.",
        "You do not have permission or a fresh step-up verification is required.",
      ],
      409: [
        "النطاق الفرعي مستخدم بالفعل أو تعارض الطلب مع عملية سابقة.",
        "This subdomain slug is already in use or conflicts with a previous request.",
      ],
      422: [
        "تحقق من صحة بيانات الشركة والمدير الأول الموضحة أدناه.",
        "Please check the highlighted company and administrator fields below.",
      ],
      429: [
        "محاولات كثيرة في وقت قصير؛ انتظر قليلًا ثم أعد المحاولة.",
        "Too many attempts; please wait a moment and try again.",
      ],
      503: [
        "خدمة التأسيس غير متاحة مؤقتًا.",
        "The provisioning service is temporarily unavailable.",
      ],
    };
    if (messages[status]) {
      return messages[status][ar ? 0 : 1];
    }
    return (
      fallbackMsg ||
      (ar
        ? "تعذر إتمام الطلب؛ تحقق من الاتصال وأعد المحاولة."
        : "The request could not be completed; check your connection and retry.")
    );
  }

  function extractFieldMap(fields?: Record<string, string[]>): Record<string, string> {
    if (!fields) return {};
    const out: Record<string, string> = {};
    for (const [key, list] of Object.entries(fields)) {
      if (Array.isArray(list) && list[0]) {
        out[key] = list[0];
      }
    }
    return out;
  }

  function handleClose() {
    if (busy || unsettled) return;
    setInitial("");
    setPassword("");
    setCode("");
    setMessage("");
    setMessageKind("");
    setFieldErrors({});
    setShowAddCompanyModal(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    setMessageKind("");
    setFieldErrors({});

    try {
      let token = await ensureProviderCsrf(false);
      const buildHeaders = (xsrf: string) => ({
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-XSRF-TOKEN": xsrf,
      });

      // 1. Provider Step-Up Authentication
      let step = await fetch("/api/v1/super/auth/step-up", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: buildHeaders(token),
        body: JSON.stringify({ password, code: code.trim() }),
      });

      if (step.status === 419) {
        token = await ensureProviderCsrf(true);
        step = await fetch("/api/v1/super/auth/step-up", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: buildHeaders(token),
          body: JSON.stringify({ password, code: code.trim() }),
        });
      }

      if (!step.ok) {
        const errBody = (await step.json().catch(() => null)) as ErrorPayload | null;
        if ([400, 401, 403, 422].includes(step.status)) {
          setFieldErrors(extractFieldMap(errBody?.error?.fields));
        }
        const text = statusMessage(step.status, errBody?.error?.message);
        setMessage(text);
        setMessageKind("error");
        toast.error(text);
        return;
      }

      // 2. Provision Company with Idempotency-Key
      if (!attempt.current) {
        attempt.current = crypto.randomUUID();
      }
      setUnsettled(true);

      const response = await fetch("/api/v1/super/companies", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          ...buildHeaders(token),
          "Idempotency-Key": attempt.current,
        },
        body: JSON.stringify({
          display_name: name.trim(),
          slug: slug.trim().toLowerCase(),
          timezone,
          first_admin_email: email.trim().toLowerCase(),
          first_admin_display_name: admin.trim(),
          initial_password: initial,
        }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => null)) as ErrorPayload | null;
        const parsedFields = extractFieldMap(errBody?.error?.fields);
        if ([400, 401, 403, 409, 422].includes(response.status)) {
          // Deterministic client/validation rejection: unlock inputs & reset attempt key
          setUnsettled(false);
          attempt.current = null;
        }
        if (response.status === 422) {
          setFieldErrors(parsedFields);
        }
        const firstFieldMsg = Object.values(parsedFields)[0];
        const text = firstFieldMsg || statusMessage(response.status, errBody?.error?.message);
        setMessage(text);
        setMessageKind("error");
        toast.error(text);
        return;
      }

      // Provisioning succeeded
      attempt.current = null;
      setUnsettled(false);
      setName("");
      setSlug("");
      setAdmin("");
      setEmail("");
      setInitial("");
      setPassword("");
      setCode("");
      setFieldErrors({});
      window.dispatchEvent(new Event("daleel-companies-refresh"));

      const okMsg = ar
        ? "تم تأسيس الشركة بنجاح. يجب على المدير الأول تفعيل حسابه وتعيين كلمة مروره الدائمة."
        : "Company provisioned successfully. The first administrator must activate their account.";
      setMessage(okMsg);
      setMessageKind("success");
      toast.success(okMsg);
    } catch {
      const netMsg = ar
        ? "تعذر إتمام الطلب؛ تحقق من الاتصال بالشبكة."
        : "The request could not be completed; check your network connection.";
      setMessage(netMsg);
      setMessageKind("error");
      toast.error(netMsg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      dir={ar ? "rtl" : "ltr"}
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-slate-100">
        {/* Sticky Header (AddCompanyModal design) */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between sticky top-0 z-10">
          <h2 className="font-bold text-slate-800 flex items-center gap-2 text-base">
            <Building2 className="w-5 h-5 text-emerald-500" />
            <span>{ar ? "إضافة وتأسيس شركة جديدة للمنصة" : "Provision New SaaS Company"}</span>
          </h2>
          <button
            type="button"
            disabled={busy || unsettled}
            onClick={handleClose}
            aria-label={ar ? "إغلاق" : "Close"}
            className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-slate-600 transition-colors disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void submit(e)} className="p-5 space-y-5">
          {/* Unsettled Network State Warning */}
          {unsettled && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {ar
                    ? "نتيجة التأسيس غير محسومة بسبب انقطاع الاستجابة."
                    : "Provisioning outcome is unresolved due to an interrupted response."}
                </p>
                <p>
                  {ar
                    ? "أعد المحاولة بنفس البيانات مع إدخال رمز مصادقة (TOTP) جديد لمنع التكرار."
                    : "Retry with the exact same data using a fresh authenticator code (idempotency protected)."}
                </p>
              </div>
            </div>
          )}

          {/* Status / Error Message Banner */}
          {message && (
            <div
              role={messageKind === "error" ? "alert" : "status"}
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium ${
                messageKind === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {messageKind === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <span>{message}</span>
            </div>
          )}

          {/* Section 1: Company Workspace */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Globe className="w-3.5 h-3.5 text-emerald-500" />
              <span>{ar ? "بيانات الشركة والنطاق" : "Company & Workspace Domain"}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600">
                  {ar ? "اسم الشركة *" : "Company Display Name *"}
                </label>
                <input
                  required
                  maxLength={160}
                  disabled={busy || unsettled}
                  value={name}
                  onChange={(e) => {
                    attempt.current = null;
                    setName(e.target.value);
                  }}
                  placeholder={ar ? "مثال: شركة النخبة العقارية" : "e.g. Elite Real Estate"}
                  className="input text-sm"
                />
                {fieldErrors.display_name && (
                  <p className="text-xs text-red-600">{fieldErrors.display_name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600">
                  {ar ? "المنطقة الزمنية *" : "Timezone *"}
                </label>
                <select
                  disabled={busy || unsettled}
                  value={timezone}
                  onChange={(e) => {
                    attempt.current = null;
                    setTimezone(e.target.value);
                  }}
                  className="input text-sm"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">
                {ar ? "النطاق الفرعي (Subdomain Slug) *" : "Subdomain Slug *"}
              </label>
              <input
                required
                maxLength={100}
                dir="ltr"
                disabled={busy || unsettled}
                value={slug}
                onChange={(e) => {
                  attempt.current = null;
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, "")
                      .replace(/--+/g, "-"),
                  );
                }}
                placeholder="elite-crm"
                className="input text-sm font-mono"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {ar ? "أحرف إنجليزية صغيرة وأرقام وشرطات فقط" : "Lowercase letters, digits, and hyphens"}
                </span>
                <span dir="ltr" className="font-mono font-semibold text-emerald-700">
                  {slug || "company"}.nadheedcrm.com
                </span>
              </div>
              {(fieldErrors.slug || fieldErrors.company) && (
                <p className="text-xs text-red-600">{fieldErrors.slug ?? fieldErrors.company}</p>
              )}
            </div>
          </div>

          {/* Section 2: First Administrator */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>{ar ? "حساب المدير الأول (Company Admin)" : "First Company Administrator"}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600">
                  {ar ? "اسم المدير الأول *" : "Administrator Name *"}
                </label>
                <input
                  required
                  maxLength={160}
                  disabled={busy || unsettled}
                  value={admin}
                  onChange={(e) => {
                    attempt.current = null;
                    setAdmin(e.target.value);
                  }}
                  placeholder={ar ? "مثال: أحمد العتيبي" : "e.g. Ahmed Al-Otaibi"}
                  className="input text-sm"
                />
                {fieldErrors.first_admin_display_name && (
                  <p className="text-xs text-red-600">{fieldErrors.first_admin_display_name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600 flex items-center gap-1">
                  <Mail className="w-3 h-3 text-slate-400" />
                  <span>{ar ? "بريد المدير الأول *" : "Administrator Email *"}</span>
                </label>
                <input
                  required
                  type="email"
                  maxLength={254}
                  dir="ltr"
                  disabled={busy || unsettled}
                  value={email}
                  onChange={(e) => {
                    attempt.current = null;
                    setEmail(e.target.value);
                  }}
                  placeholder="admin@company.com"
                  className="input text-sm font-mono"
                />
                {fieldErrors.first_admin_email && (
                  <p className="text-xs text-red-600">{fieldErrors.first_admin_email}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 flex items-center gap-1">
                <Lock className="w-3 h-3 text-slate-400" />
                <span>{ar ? "كلمة المرور الأولية المؤقتة *" : "Temporary Initial Password *"}</span>
              </label>
              <input
                required
                minLength={12}
                maxLength={1024}
                type="password"
                dir="ltr"
                disabled={busy || unsettled}
                value={initial}
                onChange={(e) => {
                  attempt.current = null;
                  setInitial(e.target.value);
                }}
                placeholder={ar ? "12 حرفًا على الأقل" : "Minimum 12 characters"}
                className="input text-sm"
              />
              {fieldErrors.initial_password && (
                <p className="text-xs text-red-600">{fieldErrors.initial_password}</p>
              )}
            </div>
          </div>

          {/* Section 3: Provider Step-Up Verification */}
          <div className="space-y-3 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Shield className="w-4 h-4 text-[var(--primary)]" />
              <span>
                {ar
                  ? "التحقق المعزز لمشرف المنصة (Step-Up MFA)"
                  : "Provider Step-Up Verification"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600">
                  {ar ? "كلمة مرور حساب المنصة *" : "Platform Password *"}
                </label>
                <input
                  required
                  type="password"
                  dir="ltr"
                  disabled={busy}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="input text-sm bg-white"
                />
              </div>

              {requiresTotp ? (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    {ar ? "رمز تطبيق المصادقة (TOTP) *" : "Authenticator Code *"}
                  </label>
                  <input
                    required
                    inputMode="numeric"
                    maxLength={10}
                    dir="ltr"
                    disabled={busy}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="000000"
                    className="input text-sm font-mono tracking-widest bg-white"
                  />
                </div>
              ) : (
                <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
                  {ar
                    ? "رمز المصادقة الثنائية غير مطلوب حاليًا حسب سياسة الأمان؛ يكفي تأكيد كلمة المرور."
                    : "TOTP code is not required under the active MFA policy; password confirmation is sufficient."}
                </div>
              )}
            </div>
          </div>

          {/* Submit Footer */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={busy || unsettled}
              onClick={handleClose}
              className="btn-outline"
            >
              {ar ? "إغلاق" : "Close"}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn-primary py-2.5 px-5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>
                {busy
                  ? ar
                    ? "جارٍ التحقق والتأسيس…"
                    : "Verifying & Provisioning…"
                  : ar
                    ? "تحقق وتأسيس الشركة"
                    : "Verify & Create Company"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
