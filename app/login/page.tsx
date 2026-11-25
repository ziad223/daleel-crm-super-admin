"use client";

import { FormEvent, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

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
          ? "تعذر إتمام المصادقة. تحقق من البيانات والمحاولة."
          : "Authentication failed. Check your details and try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir={ar ? "rtl" : "ltr"} className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="text-2xl font-bold mb-2">{ar ? "دخول إدارة المنصة" : "Platform sign in"}</h1>
        <p className="text-sm text-slate-600 mb-6">
          {state === "MFA_ENROLLMENT_REQUIRED"
            ? ar
              ? "فعّل تطبيق المصادقة الثنائية لإكمال الدخول الأول."
              : "Enroll your authenticator app to complete first sign in."
            : ar
              ? "قد يطلب الحساب رمز المصادقة إذا فعّل التحقق الثنائي."
              : "An authenticator code is required when two-factor authentication is enabled."}
        </p>
        {error && (
          <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-700">
            {error}
          </p>
        )}
        {state === "RECOVERY_CODES" ? (
          <div>
            <p className="mb-2 text-sm">
              {ar
                ? "احفظ رموز الاستعادة في مكان آمن؛ تظهر مرة واحدة."
                : "Save the recovery codes securely; they are shown once."}
            </p>
            <ul className="mb-6 space-y-1 font-mono text-sm" dir="ltr">
              {recoveryCodes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <button
              type="button"
              className="w-full rounded bg-slate-900 p-3 text-white"
              onClick={() => window.location.assign("/dashboard")}
            >
              {ar ? "متابعة" : "Continue"}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {state === "CREDENTIALS" ? (
              <>
                <label className="block text-sm">
                  {ar ? "البريد الإلكتروني" : "Email"}
                  <input
                    className="mt-1 w-full rounded border p-3"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    dir="ltr"
                  />
                </label>
                <label className="block text-sm">
                  {ar ? "كلمة المرور" : "Password"}
                  <input
                    className="mt-1 w-full rounded border p-3"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
              </>
            ) : state === "MFA_ENROLLMENT_REQUIRED" ? (
              <>
                <div className="rounded border bg-slate-50 p-3 text-sm space-y-2">
                  <p className="text-slate-700">
                    {ar
                      ? "افتح تطبيق Google Authenticator أو Authy واختر «إدخال مفتاح إعداد» (Time-based) ثم أدخل هذا المفتاح:"
                      : "Open Google Authenticator or Authy, choose 'Enter a setup key' (Time-based), and enter this key:"}
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded bg-white border p-2">
                    <code className="font-mono text-xs break-all select-all" dir="ltr">
                      {enrollSecret}
                    </code>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="shrink-0 rounded bg-slate-200 px-2 py-1 text-xs font-medium"
                    >
                      {copied ? (ar ? "تم النسخ" : "Copied") : ar ? "نسخ" : "Copy"}
                    </button>
                  </div>
                </div>
                <label className="block text-sm">
                  {ar ? "أدخل الرمز المكون من 6 أرقام من التطبيق" : "Enter the 6-digit code from your app"}
                  <input
                    className="mt-1 w-full rounded border p-3"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    dir="ltr"
                  />
                </label>
              </>
            ) : (
              <label className="block text-sm">
                {ar ? "رمز المصادقة" : "Authenticator code"}
                <input
                  className="mt-1 w-full rounded border p-3"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  dir="ltr"
                />
              </label>
            )}
            <button disabled={busy} className="w-full rounded bg-slate-900 p-3 text-white disabled:opacity-50">
              {busy ? (ar ? "جارٍ التحقق..." : "Checking...") : ar ? "متابعة" : "Continue"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
