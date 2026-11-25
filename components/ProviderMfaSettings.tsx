"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, ShieldAlert, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  getProviderMfaAccountStatus,
  startProviderMfaEnrollment,
  confirmProviderMfaEnrollment,
  ProviderMfaSettingsError,
  type MfaPolicyMode,
} from "@/lib/provider-mfa-settings";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";

type Stage = "loading" | "ready" | "password" | "confirm" | "codes" | "enrolled" | "error";

function message(error: unknown, ar: boolean): string {
  const code = error instanceof ProviderMfaSettingsError ? error.code : "unavailable";
  const english = {
    unauthorized: "Sign in again to manage MFA.",
    csrf: "Security verification failed. Refresh and try again.",
    invalid: "Check the entered value and try again.",
    retry: "Too many attempts. Please wait before retrying.",
    unavailable: "Security settings are temporarily unavailable.",
  };
  const arabic = {
    unauthorized: "سجّل الدخول مجدداً لإدارة المصادقة الثنائية.",
    csrf: "فشل التحقق الأمني. حدّث الصفحة ثم حاول مجدداً.",
    invalid: "تحقق من القيمة المدخلة ثم حاول مجدداً.",
    retry: "كثرت المحاولات. انتظر قبل إعادة المحاولة.",
    unavailable: "إعدادات الأمان غير متاحة مؤقتاً.",
  };
  return (ar ? arabic : english)[code];
}

function policyText(mode: MfaPolicyMode, ar: boolean): string {
  if (mode === "disabled") return ar ? "سياسة المنصة: معطّلة (إيقاف)" : "Platform Policy: Disabled — Off";
  if (mode === "optional") return ar ? "سياسة المنصة: اختيارية" : "Platform Policy: Optional";
  return ar ? "سياسة المنصة: إلزامية" : "Platform Policy: Required";
}

export default function ProviderMfaSettings() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const BackIcon = ar ? ArrowRight : ArrowLeft;

  const [stage, setStage] = useState<Stage>("loading");
  const [policyMode, setPolicyMode] = useState<MfaPolicyMode>("required");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  const clearSensitive = () => {
    setPassword("");
    setCode("");
    setSecret("");
    setQr("");
  };

  useEffect(() => {
    void getProviderMfaAccountStatus()
      .then((status) => {
        setPolicyMode(status.mfa_policy);
        setStage(status.state === "ENROLLED" ? "enrolled" : "ready");
      })
      .catch((error) => {
        setNotice(message(error, ar));
        setStage("error");
      });
  }, [ar]);

  useEffect(() => () => clearSensitive(), []);

  async function start(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    try {
      const setup = await startProviderMfaEnrollment(password);
      const dataUrl = await QRCode.toDataURL(setup.otpauthUri, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 224,
      });
      setSecret(setup.secret);
      setQr(dataUrl);
      setPassword("");
      setStage("confirm");
    } catch (error) {
      clearSensitive();
      const msg = message(error, ar);
      setNotice(msg);
      toast.error(msg);
      setStage("error");
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    try {
      const codes = await confirmProviderMfaEnrollment(code);
      clearSensitive();
      setRecoveryCodes(codes);
      setStage("codes");
      toast.success(
        ar ? "تم تفعيل تطبيق المصادقة بنجاح." : "Authenticator factor enrolled successfully.",
      );
    } catch (error) {
      setCode("");
      const msg = message(error, ar);
      setNotice(msg);
      toast.error(msg);
    }
  }

  async function copySecretKey() {
    try {
      await navigator.clipboard.writeText(secret);
      toast.success(ar ? "تم نسخ مفتاح الإعداد." : "Setup key copied to clipboard.");
    } catch {
      /* manual selection fallback */
    }
  }

  return (
    <div dir={ar ? "rtl" : "ltr"} className="space-y-6">
      <PageHeader
        icon={<KeyRound className="h-5 w-5" />}
        title={ar ? "إعداد المصادقة الثنائية للحساب" : "Two-Factor Authenticator Setup"}
        subtitle={
          ar
            ? "ربط تطبيق مصادقة زمني (TOTP) بحسابك في إدارة المنصة وتوليد رموز الاسترداد الاحتياطية."
            : "Link a time-based authenticator app (TOTP) to your Super Admin account and generate backup recovery codes."
        }
        badge={
          <StatusBadge
            variant={
              policyMode === "disabled"
                ? "neutral"
                : policyMode === "optional"
                  ? "warning"
                  : "success"
            }
            label={policyText(policyMode, ar)}
            dot
          />
        }
        actions={
          <Link href="/dashboard/security" className="btn-outline">
            <BackIcon className="h-4 w-4" />
            <span>{ar ? "العودة لسياسة الأمان" : "Back to Security Policy"}</span>
          </Link>
        }
      />

      <section className="mx-auto max-w-xl rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-5 text-start">
        {policyMode === "disabled" && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            {ar
              ? "ملاحظة: سياسة المصادقة الثنائية للمنصة معطّلة حاليًا؛ لن يُطلب رمز TOTP عند تسجيل الدخول ما دامت السياسة في وضع الإيقاف."
              : "Note: Platform MFA policy is currently Disabled — Off. TOTP codes will not be requested at sign-in unless policy is switched to Optional or Required."}
          </div>
        )}

        {notice && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{notice}</span>
          </div>
        )}

        {stage === "loading" && (
          <div className="space-y-3 py-6">
            <div className="h-5 w-48 animate-pulse rounded bg-slate-100" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
          </div>
        )}

        {stage === "enrolled" && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="space-y-1">
              <p className="font-bold">
                {ar
                  ? "المصادقة الثنائية مفعّلة على هذا الحساب"
                  : "Two-factor authentication is enrolled on this account"}
              </p>
              <p className="text-xs text-emerald-700">
                {policyMode === "disabled"
                  ? ar
                    ? "يظل العامل محفوظًا بأمان، ولن يُطلب الرمز إلا عند تفعيل سياسة المنصة."
                    : "Your factor remains securely stored and will be used whenever Platform MFA is set to Optional or Required."
                  : ar
                    ? "سيُطلب منك رمز التوثيق عند تسجيل الدخول وعند العمليات الحساسة."
                    : "Your authenticator code is active for sign-in and privileged step-up actions."}
              </p>
            </div>
          </div>
        )}

        {(stage === "ready" || stage === "password") && (
          <form onSubmit={(e) => void start(e)} className="space-y-4">
            <FormField
              label={ar ? "كلمة مرور حساب المنصة" : "Current Platform Password"}
              htmlFor="mfa-enroll-password"
              required
              helperText={
                ar
                  ? "أدخل كلمة مرورك الحالية لبدء إنشاء مفتاح تطبيق المصادقة."
                  : "Confirm your current password to generate a new authenticator setup key."
              }
            >
              <input
                id="mfa-enroll-password"
                className="input"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>
            <button type="submit" className="btn-primary w-full">
              {stage === "ready"
                ? ar
                  ? "بدء إعداد تطبيق المصادقة"
                  : "Set Up Authenticator App"
                : ar
                  ? "متابعة"
                  : "Continue"}
            </button>
          </form>
        )}

        {stage === "confirm" && (
          <form onSubmit={(e) => void confirm(e)} className="space-y-5">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-center space-y-3">
              <Image
                src={qr}
                alt={ar ? "رمز QR لإعداد تطبيق المصادقة" : "QR code for authenticator setup"}
                width={224}
                height={224}
                unoptimized
                className="mx-auto rounded-xl border border-slate-200 bg-white p-2"
              />
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-start">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {ar ? "أو أدخل المفتاح يدوياً:" : "Or enter setup key manually:"}
                  </p>
                  <code dir="ltr" className="block break-all font-mono text-xs font-semibold text-slate-800">
                    {secret}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => void copySecretKey()}
                  className="btn-outline btn-sm shrink-0"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{ar ? "نسخ" : "Copy"}</span>
                </button>
              </div>
            </div>

            <FormField
              label={ar ? "رمز تطبيق المصادقة (6 أرقام)" : "6-Digit Authenticator Code"}
              htmlFor="mfa-enroll-code"
              required
            >
              <input
                id="mfa-enroll-code"
                className="input font-mono tracking-widest"
                dir="ltr"
                inputMode="numeric"
                pattern="[0-9]{6}"
                autoComplete="one-time-code"
                placeholder="000000"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </FormField>

            <button type="submit" className="btn-primary w-full">
              {ar ? "تأكيد التفعيل وتسجيل الخروج" : "Confirm & Re-Authenticate"}
            </button>
          </form>
        )}

        {stage === "codes" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900">
              {ar
                ? "احفظ رموز الاستعادة الاحتياطية الآن في مكان آمن؛ لن تُعرض مرة أخرى."
                : "Save these backup recovery codes securely now; they will not be shown again."}
            </div>
            <ul
              dir="ltr"
              className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm font-semibold text-slate-800"
            >
              {recoveryCodes.map((value) => (
                <li key={value} className="rounded-lg bg-white px-3 py-1.5 border border-slate-100">
                  {value}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="btn-primary w-full"
              onClick={() => {
                setRecoveryCodes([]);
                window.location.assign("/login");
              }}
            >
              {ar ? "حفظت الرموز — سجّل الدخول مجدداً" : "I Saved Them — Sign In Again"}
            </button>
          </div>
        )}

        {stage === "error" && (
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setNotice("");
              setStage("ready");
            }}
          >
            {ar ? "إعادة المحاولة" : "Try Again"}
          </button>
        )}
      </section>
    </div>
  );
}
