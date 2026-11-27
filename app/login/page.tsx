"use client";

import { FormEvent, useState } from "react";
import { Shield, Lock, Mail, KeyRound, Copy, Check } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { FormField } from "@/components/ui/FormField";

type LoginState = "CREDENTIALS" | "MFA_REQUIRED" | "MFA_ENROLLMENT_REQUIRED" | "RECOVERY_CODES";

async function corePost(path: string, body: Record<string, string>) {
  const token = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("XSRF-TOKEN="))
    ?.slice(11);
  if (!token) throw new Error("csrf");
  const response = await fetch(`/api/v1/super/auth/${path}`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": decodeURIComponent(token),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("auth");
  return (await response.json()).data;
}

export default function LoginPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [state, setState] = useState<LoginState>("CREDENTIALS");
  const [enrollSecret, setEnrollSecret] = useState("");
  const [copied, setCopied] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(enrollSecret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* fallback to manual selection */
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (state === "CREDENTIALS") {
        const csrf = await fetch("/api/sanctum/csrf-cookie", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!csrf.ok) throw new Error("csrf");
        const data = await corePost("login", { email, password });
        if (data.state === "AUTHENTICATED") {
          window.location.assign("/dashboard");
        } else if (data.state === "MFA_REQUIRED") {
          setCode("");
          setState("MFA_REQUIRED");
        } else if (data.state === "MFA_ENROLLMENT_REQUIRED") {
          const setup = await corePost("mfa/enroll/start", {});
          setEnrollSecret(String(setup.secret ?? ""));
          setCode("");
          setState("MFA_ENROLLMENT_REQUIRED");
        } else {
          throw new Error("state");
        }
      } else if (state === "MFA_ENROLLMENT_REQUIRED") {
        const data = await corePost("mfa/enroll/confirm", { code: code.trim() });
        setRecoveryCodes(Array.isArray(data.recovery_codes) ? data.recovery_codes : []);
        setState("RECOVERY_CODES");
      } else if (state === "MFA_REQUIRED") {
        await corePost("mfa/verify", { code: code.trim() });
        window.location.assign("/dashboard");
      }
    } catch {
      setError(
        ar
          ? "تعذر إتمام المصادقة. تحقق من البيانات وأعد المحاولة."
          : "Authentication failed. Check your credentials and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      dir={ar ? "rtl" : "ltr"}
      className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 shadow-xl space-y-6 text-start">
        <div className="space-y-2">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary-soft)] border border-[var(--primary-border)] text-[var(--primary)]">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {ar ? "دخول إدارة المنصة" : "Platform Administration"}
          </h1>
          <p className="text-sm text-slate-600">
            {state === "MFA_ENROLLMENT_REQUIRED"
              ? ar
                ? "فعّل تطبيق المصادقة الثنائية لإكمال الدخول الأول."
                : "Enroll your authenticator app to complete first sign-in."
              : state === "MFA_REQUIRED"
                ? ar
                  ? "أدخل رمز التحقق الثنائي أو أحد رموز الاسترداد للمتابعة."
                  : "Enter your authenticator code or a backup recovery code."
                : ar
                  ? "سجّل الدخول بحساب مشرف المنصة المعتمد."
                  : "Sign in with your authorized Super Admin credentials."}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {state === "RECOVERY_CODES" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900">
              {ar
                ? "احفظ رموز الاستعادة في مكان آمن؛ تظهر مرة واحدة فقط."
                : "Save these recovery codes securely; they are shown once."}
            </div>
            <ul
              className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm font-semibold text-slate-800"
              dir="ltr"
            >
              {recoveryCodes.map((item) => (
                <li key={item} className="rounded-lg bg-white px-2.5 py-1.5 border border-slate-100">
                  {item}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="btn-primary w-full py-3"
              onClick={() => window.location.assign("/dashboard")}
            >
              {ar ? "متابعة إلى لوحة المنصة" : "Continue to Dashboard"}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-4">
            {state === "CREDENTIALS" ? (
              <>
                <FormField
                  label={ar ? "البريد الإلكتروني" : "Email Address"}
                  htmlFor="super-login-email"
                  required
                >
                  <div dir="ltr" className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 h-4 w-4 text-slate-400" />
                    <input
                      id="super-login-email"
                      className="input pl-10 pr-3.5"
                      type="email"
                      required
                      autoComplete="username"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                </FormField>

                <FormField
                  label={ar ? "كلمة المرور" : "Password"}
                  htmlFor="super-login-password"
                  required
                >
                  <div dir="ltr" className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 h-4 w-4 text-slate-400" />
                    <input
                      id="super-login-password"
                      className="input pl-10 pr-3.5"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>
                </FormField>
              </>
            ) : state === "MFA_ENROLLMENT_REQUIRED" ? (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-2.5">
                  <p className="text-xs leading-relaxed text-slate-700">
                    {ar
                      ? "افتح تطبيق Google Authenticator أو Authy واختر «إدخال مفتاح إعداد» (Time-based) ثم أدخل هذا المفتاح:"
                      : "Open Google Authenticator or Authy, choose 'Enter a setup key' (Time-based), and enter this key:"}
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 p-2.5">
                    <code className="font-mono text-xs font-semibold break-all select-all text-slate-800" dir="ltr">
                      {enrollSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copySecret()}
                      className="btn-outline btn-sm shrink-0"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? (ar ? "تم النسخ" : "Copied") : ar ? "نسخ" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                <FormField
                  label={ar ? "أدخل الرمز المكون من 6 أرقام من التطبيق" : "6-Digit Code From Your App"}
                  htmlFor="super-enroll-code"
                  required
                >
                  <input
                    id="super-enroll-code"
                    className="input font-mono tracking-widest"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    dir="ltr"
                  />
                </FormField>
              </>
            ) : (
              <FormField
                label={ar ? "رمز المصادقة" : "Authenticator / Recovery Code"}
                htmlFor="super-verify-code"
                required
              >
                <div dir="ltr" className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="super-verify-code"
                    className="input font-mono tracking-widest pl-10 pr-3.5"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </div>
              </FormField>
            )}

            <button disabled={busy} type="submit" className="btn-primary w-full py-3">
              {busy ? (ar ? "جارٍ التحقق..." : "Verifying...") : ar ? "متابعة" : "Continue"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
