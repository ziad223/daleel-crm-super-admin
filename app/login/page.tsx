"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { Lock, Mail, KeyRound, Copy, Check, Download, Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatBase32Secret } from "@/lib/provider-mfa-settings";
import { FormField } from "@/components/ui/FormField";
import { NadheedLogo } from "@/components/brand/NadheedLogo";

type LoginState = "CREDENTIALS" | "MFA_REQUIRED" | "MFA_ENROLLMENT_REQUIRED" | "RECOVERY_CODES";
type FactorInputMode = "totp" | "recovery";

class LoginApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly safeCode?: string,
  ) {
    super(safeCode || `HTTP_${status}`);
  }
}

async function corePost(path: string, body: Record<string, string>) {
  const token = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("XSRF-TOKEN="))
    ?.slice(11);
  if (!token) throw new LoginApiError(419, "CSRF");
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
  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as { error?: { code?: string } } | null;
    throw new LoginApiError(response.status, json?.error?.code);
  }
  return (await response.json()).data;
}

function downloadRecoveryCodesFile(codes: string[]) {
  const content = [
    "Super Admin Two-Factor Recovery Codes",
    "Store these single-use backup codes in a secure password manager.",
    "---------------------------------------------------------------",
    ...codes,
    "",
  ].join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "super-admin-recovery-codes.txt";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function LoginPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [factorMode, setFactorMode] = useState<FactorInputMode>("totp");
  const [state, setState] = useState<LoginState>("CREDENTIALS");
  const [enrollSecret, setEnrollSecret] = useState("");
  const [enrollQr, setEnrollQr] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      setEnrollSecret("");
      setEnrollQr("");
      setPassword("");
      setShowPassword(false);
      setCode("");
    };
  }, []);

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(enrollSecret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* fallback to manual selection */
    }
  }

  async function copyAllRecoveryCodes() {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join("\n"));
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
    } catch {
      /* fallback */
    }
  }

  function errorMessageFor(caught: unknown): string {
    if (caught instanceof LoginApiError) {
      if (caught.status === 429 || caught.safeCode === "PROVIDER_RATE_LIMITED") {
        return ar
          ? "كثرت المحاولات. يرجى الانتظار بضع دقائق قبل إعادة المحاولة."
          : "Too many attempts. Please wait a few minutes before retrying.";
      }
      if (caught.safeCode === "PROVIDER_MFA_REPLAYED") {
        return ar
          ? "تم استخدام هذا الرمز بالفعل. انتظر الرمز الجديد بعد 30 ثانية."
          : "This code was already used. Wait for the next 30-second authenticator code.";
      }
      if (caught.safeCode === "PROVIDER_MFA_INVALID") {
        return ar
          ? "رمز المصادقة أو رمز الاسترداد غير صحيح. تحقق من الساعة والتطبيق وأعد المحاولة."
          : "Invalid authenticator or recovery code. Check your device clock and try again.";
      }
    }
    return ar
      ? "تعذر إتمام المصادقة. تحقق من البيانات وأعد المحاولة."
      : "Authentication failed. Check your credentials and try again.";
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
        if (!csrf.ok) throw new LoginApiError(csrf.status, "CSRF");
        const data = await corePost("login", { email, password });
        if (data.state === "AUTHENTICATED") {
          window.location.assign("/dashboard");
        } else if (data.state === "MFA_REQUIRED") {
          setCode("");
          setFactorMode("totp");
          setState("MFA_REQUIRED");
        } else if (data.state === "MFA_ENROLLMENT_REQUIRED") {
          const setup = await corePost("mfa/enroll/start", {});
          const rawSecret = String(setup.secret ?? "");
          const otpauthUri = String(setup.otpauth_uri ?? "");
          const dataUrl = otpauthUri.startsWith("otpauth://totp/")
            ? await QRCode.toDataURL(otpauthUri, {
                errorCorrectionLevel: "M",
                margin: 1,
                width: 224,
              })
            : "";
          setEnrollSecret(rawSecret);
          setEnrollQr(dataUrl);
          setCode("");
          setState("MFA_ENROLLMENT_REQUIRED");
        } else {
          throw new LoginApiError(500, "STATE");
        }
      } else if (state === "MFA_ENROLLMENT_REQUIRED") {
        const data = await corePost("mfa/enroll/confirm", { code: code.trim() });
        setEnrollSecret("");
        setEnrollQr("");
        setPassword("");
        setCode("");
        setRecoveryCodes(Array.isArray(data.recovery_codes) ? data.recovery_codes : []);
        setState("RECOVERY_CODES");
      } else if (state === "MFA_REQUIRED") {
        await corePost("mfa/verify", { code: code.trim() });
        window.location.assign("/dashboard");
      }
    } catch (caught) {
      setError(errorMessageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      dir={ar ? "rtl" : "ltr"}
      className="relative min-h-screen flex items-center justify-center overflow-hidden bg-slate-50 bg-[radial-gradient(ellipse_at_top,_rgba(30,58,138,0.09),_transparent_58%),radial-gradient(ellipse_at_bottom_right,_rgba(5,150,105,0.06),_transparent_52%)] p-4 sm:p-6"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-xs p-7 sm:p-8 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/[0.03] space-y-6 text-start">
        <div className="space-y-3 border-b border-slate-100 pb-5">
          <div className="flex items-center justify-between gap-3">
            <NadheedLogo variant="login" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {ar ? "دخول إدارة المنصة" : "Platform Administration"}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {state === "MFA_ENROLLMENT_REQUIRED"
                ? ar
                  ? "امسح رمز QR بتطبيق المصادقة الثنائية لإكمال الدخول الأول."
                  : "Scan the QR code with your authenticator app to complete first sign-in."
                : state === "MFA_REQUIRED"
                  ? ar
                    ? "أدخل رمز التحقق الثنائي أو أحد رموز الاسترداد للمتابعة."
                    : "Enter your authenticator code or a backup recovery code."
                  : state === "RECOVERY_CODES"
                    ? ar
                      ? "احفظ رموز الاسترداد الاحتياطية قبل المتابعة."
                      : "Save your backup recovery codes before continuing."
                    : ar
                      ? "سجّل الدخول بحساب مشرف المنصة المعتمد."
                      : "Sign in with your authorized Super Admin credentials."}
            </p>
          </div>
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
                ? "احفظ رموز الاستعادة في مكان آمن؛ تظهر مرة واحدة فقط ولن يمكن عرضها مجددًا."
                : "Save these recovery codes securely; they are shown only once and cannot be retrieved later."}
            </div>
            <ul
              className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs font-semibold text-slate-800"
              dir="ltr"
            >
              {recoveryCodes.map((item) => (
                <li key={item} className="rounded-lg bg-white px-3 py-1.5 border border-slate-100 select-all">
                  {item}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void copyAllRecoveryCodes()}
                className="btn-outline w-full"
              >
                {copiedCodes ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copiedCodes ? (ar ? "تم النسخ" : "Copied") : ar ? "نسخ الكل" : "Copy All"}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadRecoveryCodesFile(recoveryCodes)}
                className="btn-outline w-full"
              >
                <Download className="h-4 w-4" />
                <span>{ar ? "تنزيل (.txt)" : "Download .txt"}</span>
              </button>
            </div>
            <button
              type="button"
              className="btn-primary w-full py-3"
              onClick={() => {
                setRecoveryCodes([]);
                window.location.assign("/dashboard");
              }}
            >
              {ar ? "حفظت الرموز — متابعة إلى لوحة المنصة" : "I Saved Them — Continue to Dashboard"}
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
                    <Mail className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-slate-400" />
                    <input
                      id="super-login-email"
                      className="input ps-10 pe-3.5"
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
                    <Lock className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-slate-400" />
                    <input
                      id="super-login-password"
                      className="input ps-10 pe-11"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? ar
                            ? "إخفاء كلمة المرور"
                            : "Hide password"
                          : ar
                            ? "إظهار كلمة المرور"
                            : "Show password"
                      }
                      aria-pressed={showPassword}
                      className="absolute top-1/2 -translate-y-1/2 end-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/30 transition-colors"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </FormField>
              </>
            ) : state === "MFA_ENROLLMENT_REQUIRED" ? (
              <>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center space-y-3">
                  {enrollQr && (
                    <Image
                      src={enrollQr}
                      alt={ar ? "رمز QR لتطبيق المصادقة" : "Authenticator setup QR code"}
                      width={208}
                      height={208}
                      unoptimized
                      className="mx-auto rounded-xl border border-slate-200 bg-white p-2"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 p-2.5 text-start">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-500">
                        {ar ? "أو أدخل مفتاح الإعداد يدوياً (Time-based):" : "Or enter setup key manually (Time-based):"}
                      </p>
                      <code
                        className="mt-0.5 block font-mono text-xs font-semibold break-all select-all text-slate-800"
                        dir="ltr"
                      >
                        {formatBase32Secret(enrollSecret)}
                      </code>
                    </div>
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
                    pattern="[0-9]{6}"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    dir="ltr"
                  />
                </FormField>
              </>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFactorMode("totp");
                      setCode("");
                    }}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      factorMode === "totp"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {ar ? "رمز التطبيق (6 أرقام)" : "6-Digit App Code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFactorMode("recovery");
                      setCode("");
                    }}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      factorMode === "recovery"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {ar ? "رمز استرداد احتياطي" : "Backup Recovery Code"}
                  </button>
                </div>

                <FormField
                  label={
                    factorMode === "totp"
                      ? ar
                        ? "رمز تطبيق المصادقة (6 أرقام)"
                        : "6-Digit Authenticator Code"
                      : ar
                        ? "رمز الاسترداد الاحتياطي (32 حرفاً)"
                        : "32-Character Recovery Code"
                  }
                  htmlFor="super-verify-code"
                  required
                >
                  <div dir="ltr" className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-slate-400" />
                    <input
                      id="super-verify-code"
                      className={`input font-mono ps-10 pe-3.5 ${
                        factorMode === "totp" ? "tracking-widest" : "text-xs"
                      }`}
                      inputMode={factorMode === "totp" ? "numeric" : "text"}
                      pattern={factorMode === "totp" ? "[0-9]{6}" : "[A-Fa-f0-9]{32}"}
                      autoComplete={factorMode === "totp" ? "one-time-code" : "off"}
                      spellCheck={false}
                      placeholder={factorMode === "totp" ? "000000" : "A1B2C3D4..."}
                      required
                      value={code}
                      onChange={(event) =>
                        setCode(
                          factorMode === "totp"
                            ? event.target.value.replace(/\D/g, "").slice(0, 6)
                            : event.target.value.replace(/[^A-Fa-f0-9]/g, "").toUpperCase().slice(0, 32),
                        )
                      }
                    />
                  </div>
                </FormField>
              </div>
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
