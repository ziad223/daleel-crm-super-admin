"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getProviderMfaAccountStatus,
  startProviderMfaEnrollment,
  confirmProviderMfaEnrollment,
  disableProviderMfa,
  startProviderMfaRotate,
  confirmProviderMfaRotate,
  regenerateProviderRecoveryCodes,
  formatBase32Secret,
  ProviderMfaSettingsError,
  type MfaPolicyMode,
  type ProviderMfaAccountStatus,
} from "@/lib/provider-mfa-settings";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";

type Stage = "loading" | "ready" | "confirm" | "codes" | "enrolled" | "error";
type ActiveModal =
  | null
  | "disable"
  | "rotate-verify"
  | "rotate-scan"
  | "rotate-codes"
  | "regen-verify"
  | "regen-codes";
type CodeMode = "totp" | "recovery";

function errorMessage(error: unknown, ar: boolean): string {
  if (error instanceof ProviderMfaSettingsError) {
    if (error.safeCode === "PROVIDER_MFA_REPLAYED") {
      return ar
        ? "تم استخدام هذا الرمز مسبقاً. انتظر الرمز التالي (30 ثانية) وأعد المحاولة."
        : "This code was already used. Wait for the next 30-second code and try again.";
    }
    if (error.safeCode === "PROVIDER_MFA_INVALID") {
      return ar
        ? "رمز المصادقة غير صحيح. تحقق من الرمز وساعة جهازك ثم حاول مجدداً."
        : "Invalid authenticator code. Verify the code and device clock, then retry.";
    }
    if (error.safeCode === "PROVIDER_AUTHORIZATION_DENIED") {
      return ar
        ? "لا يمكن تعطيل المصادقة الثنائية بينما سياسة المنصة مضبوطة على إلزامية."
        : "Two-factor authentication cannot be disabled while platform policy is Required.";
    }
    const english = {
      unauthorized: "Verification failed. Check your password and code, or sign in again.",
      csrf: "Security verification failed. Refresh and try again.",
      invalid: "Check the entered password or code format and try again.",
      retry: "Too many attempts. Please wait a few minutes before retrying.",
      unavailable: "Security settings are temporarily unavailable.",
    };
    const arabic = {
      unauthorized: "فشل التحقق. تأكد من كلمة المرور والرمز أو سجّل الدخول مجدداً.",
      csrf: "فشل التحقق الأمني. حدّث الصفحة ثم حاول مجدداً.",
      invalid: "تحقق من صيغة كلمة المرور أو الرمز ثم حاول مجدداً.",
      retry: "كثرت المحاولات. انتظر بضع دقائق قبل إعادة المحاولة.",
      unavailable: "إعدادات الأمان غير متاحة مؤقتاً.",
    };
    return (ar ? arabic : english)[error.code];
  }
  return ar ? "إعدادات الأمان غير متاحة مؤقتاً." : "Security settings are temporarily unavailable.";
}

function policyText(mode: MfaPolicyMode, ar: boolean): string {
  if (mode === "disabled") return ar ? "سياسة المنصة: معطّلة (إيقاف)" : "Platform Policy: Disabled — Off";
  if (mode === "optional") return ar ? "سياسة المنصة: اختيارية" : "Platform Policy: Optional";
  return ar ? "سياسة المنصة: إلزامية" : "Platform Policy: Required";
}

function downloadCodes(codes: string[]) {
  const content = [
    "Super Admin Two-Factor Backup Recovery Codes",
    "Keep these single-use codes in a secure offline vault or password manager.",
    "-------------------------------------------------------------------------",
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

export default function ProviderMfaSettings() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const BackIcon = ar ? ArrowRight : ArrowLeft;

  const [stage, setStage] = useState<Stage>("loading");
  const [account, setAccount] = useState<ProviderMfaAccountStatus | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Modal state for enrolled lifecycle actions (Disable / Rotate / Regenerate Recovery Codes)
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [modalPassword, setModalPassword] = useState("");
  const [modalCode, setModalCode] = useState("");
  const [modalCodeMode, setModalCodeMode] = useState<CodeMode>("totp");
  const [modalSecret, setModalSecret] = useState("");
  const [modalQr, setModalQr] = useState("");
  const [modalNewCode, setModalNewCode] = useState("");
  const [modalCodes, setModalCodes] = useState<string[]>([]);
  const [modalError, setModalError] = useState("");
  const [modalBusy, setModalBusy] = useState(false);

  const clearEnrollSensitive = useCallback(() => {
    setPassword("");
    setCode("");
    setSecret("");
    setQr("");
  }, []);

  const clearModalSensitive = useCallback(() => {
    setModalPassword("");
    setModalCode("");
    setModalCodeMode("totp");
    setModalSecret("");
    setModalQr("");
    setModalNewCode("");
    setModalCodes([]);
    setModalError("");
    setModalBusy(false);
  }, []);

  const loadStatus = useCallback(async () => {
    setNotice("");
    try {
      const status = await getProviderMfaAccountStatus();
      setAccount(status);
      setStage(status.state === "ENROLLED" ? "enrolled" : "ready");
    } catch (error) {
      setNotice(errorMessage(error, ar));
      setStage("error");
    }
  }, [ar]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const onPolicyChanged = () => {
      void loadStatus();
    };
    window.addEventListener("daleel-mfa-policy-changed", onPolicyChanged);
    return () => {
      window.removeEventListener("daleel-mfa-policy-changed", onPolicyChanged);
      clearEnrollSensitive();
      clearModalSensitive();
    };
  }, [loadStatus, clearEnrollSensitive, clearModalSensitive]);

  function openModal(next: ActiveModal) {
    clearModalSensitive();
    setActiveModal(next);
  }

  function closeModal() {
    clearModalSensitive();
    setActiveModal(null);
  }

  async function startEnroll(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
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
      setPassword("");
      const msg = errorMessage(error, ar);
      setNotice(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function confirmEnroll(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const codes = await confirmProviderMfaEnrollment(code);
      clearEnrollSensitive();
      setRecoveryCodes(codes);
      setStage("codes");
      toast.success(
        ar ? "تم تفعيل تطبيق المصادقة بنجاح." : "Authenticator factor enrolled successfully.",
      );
    } catch (error) {
      setCode("");
      const msg = errorMessage(error, ar);
      setNotice(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleDisableSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (modalBusy) return;
    setModalBusy(true);
    setModalError("");
    try {
      await disableProviderMfa(modalPassword, modalCode);
      closeModal();
      clearEnrollSensitive();
      toast.success(
        ar
          ? "تم تعطيل المصادقة الثنائية ومسح المفتاح ورموز الاسترداد نهائياً."
          : "Two-factor authentication disabled. Old secret and recovery codes were permanently wiped.",
      );
      await loadStatus();
    } catch (error) {
      setModalCode("");
      const msg = errorMessage(error, ar);
      setModalError(msg);
      toast.error(msg);
    } finally {
      setModalBusy(false);
    }
  }

  async function handleRotateStart(event: React.FormEvent) {
    event.preventDefault();
    if (modalBusy) return;
    setModalBusy(true);
    setModalError("");
    try {
      const setup = await startProviderMfaRotate(modalPassword, modalCode);
      const dataUrl = await QRCode.toDataURL(setup.otpauthUri, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 224,
      });
      setModalPassword("");
      setModalCode("");
      setModalSecret(setup.secret);
      setModalQr(dataUrl);
      setModalNewCode("");
      setActiveModal("rotate-scan");
    } catch (error) {
      setModalCode("");
      const msg = errorMessage(error, ar);
      setModalError(msg);
      toast.error(msg);
    } finally {
      setModalBusy(false);
    }
  }

  async function handleRotateConfirm(event: React.FormEvent) {
    event.preventDefault();
    if (modalBusy) return;
    setModalBusy(true);
    setModalError("");
    try {
      const codes = await confirmProviderMfaRotate(modalNewCode);
      setModalSecret("");
      setModalQr("");
      setModalNewCode("");
      setModalCodes(codes);
      setActiveModal("rotate-codes");
      toast.success(
        ar
          ? "تم تدوير مفتاح تطبيق المصادقة وتجديد رموز الاسترداد بنجاح."
          : "Authenticator rotated and fresh recovery codes generated.",
      );
      void loadStatus();
    } catch (error) {
      setModalNewCode("");
      const msg = errorMessage(error, ar);
      setModalError(msg);
      toast.error(msg);
    } finally {
      setModalBusy(false);
    }
  }

  async function handleRegenerateCodes(event: React.FormEvent) {
    event.preventDefault();
    if (modalBusy) return;
    setModalBusy(true);
    setModalError("");
    try {
      const codes = await regenerateProviderRecoveryCodes(modalPassword, modalCode);
      setModalPassword("");
      setModalCode("");
      setModalCodes(codes);
      setActiveModal("regen-codes");
      toast.success(
        ar
          ? "تم توليد 10 رموز استرداد جديدة وإلغاء الرموز السابقة."
          : "10 fresh recovery codes generated; all previous codes were revoked.",
      );
      void loadStatus();
    } catch (error) {
      setModalCode("");
      const msg = errorMessage(error, ar);
      setModalError(msg);
      toast.error(msg);
    } finally {
      setModalBusy(false);
    }
  }

  async function copyRawSecret(raw: string) {
    try {
      await navigator.clipboard.writeText(raw);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
      toast.success(ar ? "تم نسخ مفتاح الإعداد." : "Setup key copied to clipboard.");
    } catch {
      /* manual selection fallback */
    }
  }

  async function copyCodesList(list: string[]) {
    try {
      await navigator.clipboard.writeText(list.join("\n"));
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
      toast.success(ar ? "تم نسخ جميع رموز الاسترداد." : "All recovery codes copied.");
    } catch {
      /* manual selection fallback */
    }
  }

  const policyMode: MfaPolicyMode = account?.mfa_policy ?? "required";

  return (
    <div dir={ar ? "rtl" : "ltr"} className="space-y-6">
      <PageHeader
        icon={<KeyRound className="h-5 w-5" />}
        title={ar ? "إدارة المصادقة الثنائية لحسابي (TOTP)" : "My Two-Factor Authenticator (TOTP)"}
        subtitle={
          ar
            ? "تفعيل أو تدوير أو تعطيل تطبيق المصادقة الزمني لحسابك وتوليد رموز الاسترداد الاحتياطية وفق معيار RFC 6238."
            : "Enroll, rotate, or disable your personal TOTP authenticator app and manage single-use backup recovery codes."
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

      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-5 text-start">
        {policyMode === "disabled" && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            {ar
              ? "ملاحظة: سياسة المصادقة الثنائية للمنصة معطّلة حاليًا؛ لن يُطلب رمز TOTP عند تسجيل الدخول ما دامت السياسة في وضع الإيقاف. يمكنك إدارة مفتاحك الشخصي بحرية أدناه."
              : "Note: Platform MFA policy is currently Disabled — Off. TOTP prompts are paused at sign-in until policy is switched to Optional or Required. You can still manage your personal authenticator below."}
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

        {stage === "enrolled" && account && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div className="space-y-1">
                  <p className="font-bold">
                    {ar
                      ? "المصادقة الثنائية (TOTP) مفعّلة على حسابك"
                      : "Two-factor authentication (TOTP) is active on your account"}
                  </p>
                  {account.enrolled_at && (
                    <p className="text-xs text-emerald-800">
                      {ar ? "تاريخ آخر تفعيل/تدوير: " : "Last enrolled/rotated: "}
                      <span dir="ltr" className="font-mono font-semibold">
                        {new Date(account.enrolled_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <StatusBadge
                variant={account.recovery_codes_remaining <= 2 ? "warning" : "success"}
                label={
                  ar
                    ? `رموز الاسترداد المتبقية: ${account.recovery_codes_remaining} / 10`
                    : `Recovery Codes: ${account.recovery_codes_remaining} / 10`
                }
                dot
              />
            </div>

            {account.recovery_codes_remaining <= 2 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
                {ar
                  ? "تنبيه: تبقّى لديك رمزان أو أقل للاسترداد الاحتياطي. يُنصح بتجديد رموز الاسترداد الآن وحفظها في مكان آمن."
                  : "Warning: You have 2 or fewer unused backup recovery codes remaining. Regenerate a fresh set now."}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <RotateCcw className="h-4 w-4 text-[var(--primary)]" />
                    <span>{ar ? "تدوير / تغيير تطبيق المصادقة" : "Rotate Authenticator App"}</span>
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {ar
                      ? "تبديل هاتفك أو تجديد المفتاح السري بمسح رمز QR جديد وتوليد رموز استرداد جديدة دون تعطيل الحماية."
                      : "Switch devices or rotate your secret key with a fresh QR code and new recovery codes without turning off protection."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModal("rotate-verify")}
                  className="btn-outline w-full"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{ar ? "تدوير المفتاح" : "Rotate Authenticator"}</span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-[var(--primary)]" />
                    <span>{ar ? "تجديد رموز الاسترداد" : "Regenerate Recovery Codes"}</span>
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {ar
                      ? "إصدار 10 رموز استرداد احتياطية جديدة وإبطال كافة الرموز السابقة فوراً (يتطلب رمز التطبيق الحي)."
                      : "Generate 10 fresh backup codes and immediately revoke all older ones (requires live 6-digit TOTP)."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModal("regen-verify")}
                  className="btn-outline w-full"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>{ar ? "تجديد الرموز" : "Regenerate Codes"}</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-red-200/80 bg-red-50/40 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-red-900 flex items-center gap-2">
                    <ShieldOff className="h-4 w-4 text-red-600" />
                    <span>{ar ? "تعطيل المصادقة الثنائية لحسابي" : "Disable Two-Factor Authentication"}</span>
                  </h3>
                  <p className="text-xs text-red-800/90 leading-relaxed">
                    {account.can_disable
                      ? ar
                        ? "تعطيل 2FA يمسح المفتاح السري ورموز الاسترداد نهائياً من قاعدة البيانات؛ وعند إعادة التفعيل ستحتاج لمسح رمز QR جديد بالكامل."
                        : "Disabling 2FA permanently wipes your TOTP secret and all recovery codes; re-enabling later requires scanning a brand-new QR code."
                      : ar
                        ? "التعطيل غير متاح لأن سياسة المنصة مضبوطة على «إلزامية (Required)». لتبديل جهازك استخدم خيار «تدوير المفتاح» أعلاه."
                        : "Self-disable is blocked because Platform MFA Policy is set to Required. Use 'Rotate Authenticator' above to switch devices."}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!account.can_disable}
                  onClick={() => openModal("disable")}
                  className="btn-danger shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ShieldOff className="h-4 w-4" />
                  <span>{ar ? "تعطيل 2FA" : "Disable 2FA"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {stage === "ready" && (
          <form onSubmit={(e) => void startEnroll(e)} className="space-y-4">
            <FormField
              label={ar ? "كلمة مرور حساب المنصة" : "Current Platform Password"}
              htmlFor="mfa-enroll-password"
              required
              helperText={
                ar
                  ? "أدخل كلمة مرورك الحالية لتوليد مفتاح مصادقة جديد (256-bit) ورمز QR."
                  : "Confirm your current password to generate a fresh 256-bit authenticator secret and QR code."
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
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy
                ? ar
                  ? "جارٍ توليد المفتاح..."
                  : "Generating Setup Key..."
                : ar
                  ? "بدء إعداد تطبيق المصادقة"
                  : "Set Up Authenticator App"}
            </button>
          </form>
        )}

        {stage === "confirm" && (
          <form onSubmit={(e) => void confirmEnroll(e)} className="space-y-5">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-center space-y-3">
              {qr && (
                <Image
                  src={qr}
                  alt={ar ? "رمز QR لإعداد تطبيق المصادقة" : "QR code for authenticator setup"}
                  width={224}
                  height={224}
                  unoptimized
                  className="mx-auto rounded-xl border border-slate-200 bg-white p-2"
                />
              )}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-start">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {ar ? "أو أدخل المفتاح يدوياً (Time-based):" : "Or enter setup key manually (Time-based):"}
                  </p>
                  <code dir="ltr" className="mt-0.5 block break-all font-mono text-xs font-semibold text-slate-800 select-all">
                    {formatBase32Secret(secret)}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => void copyRawSecret(secret)}
                  className="btn-outline btn-sm shrink-0"
                >
                  {copiedSecret ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedSecret ? (ar ? "تم النسخ" : "Copied") : ar ? "نسخ" : "Copy"}</span>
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

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  clearEnrollSensitive();
                  setNotice("");
                  setStage("ready");
                }}
                className="btn-outline"
              >
                {ar ? "إلغاء" : "Cancel"}
              </button>
              <button type="submit" disabled={busy} className="btn-primary flex-1">
                {busy
                  ? ar
                    ? "جارٍ التفعيل..."
                    : "Confirming..."
                  : ar
                    ? "تأكيد التفعيل وتسجيل الخروج"
                    : "Confirm & Re-Authenticate"}
              </button>
            </div>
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
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs font-semibold text-slate-800"
            >
              {recoveryCodes.map((value) => (
                <li key={value} className="rounded-lg bg-white px-3 py-1.5 border border-slate-100 select-all">
                  {value}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => void copyCodesList(recoveryCodes)} className="btn-outline w-full">
                {copiedCodes ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copiedCodes ? (ar ? "تم النسخ" : "Copied") : ar ? "نسخ الكل" : "Copy All"}</span>
              </button>
              <button type="button" onClick={() => downloadCodes(recoveryCodes)} className="btn-outline w-full">
                <Download className="h-4 w-4" />
                <span>{ar ? "تنزيل (.txt)" : "Download .txt"}</span>
              </button>
            </div>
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
              setStage("loading");
              void loadStatus();
            }}
          >
            <RefreshCw className="h-4 w-4" />
            <span>{ar ? "إعادة المحاولة" : "Retry"}</span>
          </button>
        )}
      </section>

      {/* Lifecycle Action Modals (Disable / Rotate / Regenerate Recovery Codes) */}
      {activeModal !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 text-start"
          dir={ar ? "rtl" : "ltr"}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                {activeModal === "disable" &&
                  (ar ? "تأكيد تعطيل المصادقة الثنائية" : "Confirm Disable Two-Factor Auth")}
                {(activeModal === "rotate-verify" || activeModal === "rotate-scan" || activeModal === "rotate-codes") &&
                  (ar ? "تدوير تطبيق المصادقة" : "Rotate Authenticator App")}
                {(activeModal === "regen-verify" || activeModal === "regen-codes") &&
                  (ar ? "تجديد رموز الاسترداد الاحتياطية" : "Regenerate Recovery Codes")}
              </h2>
              <button
                type="button"
                disabled={modalBusy}
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {modalError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                  {modalError}
                </div>
              )}

              {(activeModal === "disable" || activeModal === "rotate-verify") && (
                <form
                  onSubmit={(e) =>
                    void (activeModal === "disable" ? handleDisableSubmit(e) : handleRotateStart(e))
                  }
                  className="space-y-4"
                >
                  {activeModal === "disable" && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 leading-relaxed">
                      {ar
                        ? "تحذير: سيؤدي التعطيل إلى مسح مفتاح TOTP وجميع رموز الاسترداد نهائياً وإغلاق جميع الجلسات الأخرى. لإعادة التفعيل لاحقاً ستحتاج إلى مسح رمز QR جديد."
                        : "Warning: Disabling permanently wipes your TOTP secret and all recovery codes and revokes other sessions. Re-enabling requires scanning a brand-new QR code."}
                    </div>
                  )}

                  <FormField label={ar ? "كلمة المرور الحالية" : "Current Password"} htmlFor="modal-mfa-pass" required>
                    <input
                      id="modal-mfa-pass"
                      type="password"
                      dir="ltr"
                      autoComplete="current-password"
                      required
                      className="input"
                      value={modalPassword}
                      onChange={(e) => setModalPassword(e.target.value)}
                    />
                  </FormField>

                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setModalCodeMode("totp");
                        setModalCode("");
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold ${
                        modalCodeMode === "totp" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                      }`}
                    >
                      {ar ? "رمز التطبيق (6 أرقام)" : "6-Digit Code"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModalCodeMode("recovery");
                        setModalCode("");
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold ${
                        modalCodeMode === "recovery" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                      }`}
                    >
                      {ar ? "رمز استرداد" : "Recovery Code"}
                    </button>
                  </div>

                  <FormField
                    label={
                      modalCodeMode === "totp"
                        ? ar
                          ? "رمز التطبيق الحالي (6 أرقام)"
                          : "Current 6-Digit Authenticator Code"
                        : ar
                          ? "أحد رموز الاسترداد الاحتياطية"
                          : "Backup Recovery Code (32 hex chars)"
                    }
                    htmlFor="modal-mfa-code"
                    required
                  >
                    <input
                      id="modal-mfa-code"
                      dir="ltr"
                      className={`input font-mono ${modalCodeMode === "totp" ? "tracking-widest" : "text-xs"}`}
                      inputMode={modalCodeMode === "totp" ? "numeric" : "text"}
                      pattern={modalCodeMode === "totp" ? "[0-9]{6}" : "[A-Fa-f0-9]{32}"}
                      placeholder={modalCodeMode === "totp" ? "000000" : "A1B2C3D4..."}
                      required
                      value={modalCode}
                      onChange={(e) =>
                        setModalCode(
                          modalCodeMode === "totp"
                            ? e.target.value.replace(/\D/g, "").slice(0, 6)
                            : e.target.value.replace(/[^A-Fa-f0-9]/g, "").toUpperCase().slice(0, 32),
                        )
                      }
                    />
                  </FormField>

                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button type="button" disabled={modalBusy} onClick={closeModal} className="btn-outline">
                      {ar ? "إلغاء" : "Cancel"}
                    </button>
                    <button
                      type="submit"
                      disabled={modalBusy}
                      className={activeModal === "disable" ? "btn-danger" : "btn-primary"}
                    >
                      {modalBusy
                        ? ar
                          ? "جارٍ التحقق..."
                          : "Verifying..."
                        : activeModal === "disable"
                          ? ar
                            ? "تأكيد التعطيل ومسح المفتاح"
                            : "Confirm Disable & Wipe"
                          : ar
                            ? "متابعة لتوليد QR جديد"
                            : "Continue to New QR"}
                    </button>
                  </div>
                </form>
              )}

              {activeModal === "rotate-scan" && (
                <form onSubmit={(e) => void handleRotateConfirm(e)} className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center space-y-2.5">
                    {modalQr && (
                      <Image
                        src={modalQr}
                        alt={ar ? "رمز QR الجديد لتطبيق المصادقة" : "New authenticator QR code"}
                        width={200}
                        height={200}
                        unoptimized
                        className="mx-auto rounded-xl border border-slate-200 bg-white p-2"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-start">
                      <code dir="ltr" className="block break-all font-mono text-xs font-semibold text-slate-800 select-all">
                        {formatBase32Secret(modalSecret)}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyRawSecret(modalSecret)}
                        className="btn-outline btn-sm shrink-0"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{ar ? "نسخ" : "Copy"}</span>
                      </button>
                    </div>
                  </div>

                  <FormField
                    label={ar ? "أدخل رمز 6 أرقام من التطبيق الجديد" : "Enter 6-Digit Code from New App"}
                    htmlFor="modal-rotate-new-code"
                    required
                  >
                    <input
                      id="modal-rotate-new-code"
                      dir="ltr"
                      className="input font-mono tracking-widest"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      required
                      value={modalNewCode}
                      onChange={(e) => setModalNewCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                  </FormField>

                  <div className="flex items-center justify-end gap-2.5">
                    <button type="button" disabled={modalBusy} onClick={closeModal} className="btn-outline">
                      {ar ? "إلغاء" : "Cancel"}
                    </button>
                    <button type="submit" disabled={modalBusy} className="btn-primary">
                      {modalBusy ? (ar ? "جارٍ التفعيل..." : "Confirming...") : ar ? "اعتماد المفتاح الجديد" : "Activate New Key"}
                    </button>
                  </div>
                </form>
              )}

              {activeModal === "regen-verify" && (
                <form onSubmit={(e) => void handleRegenerateCodes(e)} className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {ar
                      ? "سيؤدي هذا الإجراء إلى إلغاء جميع رموز الاسترداد السابقة وإصدار 10 رموز جديدة. يتطلب التحقق بكلمة المرور ورمز تطبيق المصادقة الحي (6 أرقام)."
                      : "This revokes all previous recovery codes and generates 10 fresh single-use codes. Requires your current password and a live 6-digit TOTP code."}
                  </p>
                  <FormField label={ar ? "كلمة المرور الحالية" : "Current Password"} htmlFor="modal-regen-pass" required>
                    <input
                      id="modal-regen-pass"
                      type="password"
                      dir="ltr"
                      autoComplete="current-password"
                      required
                      className="input"
                      value={modalPassword}
                      onChange={(e) => setModalPassword(e.target.value)}
                    />
                  </FormField>
                  <FormField label={ar ? "رمز التطبيق الحي (6 أرقام)" : "Live 6-Digit Authenticator Code"} htmlFor="modal-regen-code" required>
                    <input
                      id="modal-regen-code"
                      dir="ltr"
                      className="input font-mono tracking-widest"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      required
                      value={modalCode}
                      onChange={(e) => setModalCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                  </FormField>
                  <div className="flex items-center justify-end gap-2.5">
                    <button type="button" disabled={modalBusy} onClick={closeModal} className="btn-outline">
                      {ar ? "إلغاء" : "Cancel"}
                    </button>
                    <button type="submit" disabled={modalBusy} className="btn-primary">
                      {modalBusy ? (ar ? "جارٍ التوليد..." : "Generating...") : ar ? "توليد رموز جديدة" : "Generate New Codes"}
                    </button>
                  </div>
                </form>
              )}

              {(activeModal === "rotate-codes" || activeModal === "regen-codes") && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                    {ar
                      ? "احفظ هذه الرموز الجديدة الآن؛ تم إبطال كافة الرموز السابقة ولن تُعرض هذه القائمة مجدداً."
                      : "Save these fresh recovery codes now; all previous codes are revoked and this list will not be shown again."}
                  </div>
                  <ul
                    dir="ltr"
                    className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs font-semibold text-slate-800"
                  >
                    {modalCodes.map((c) => (
                      <li key={c} className="rounded-lg bg-white px-2.5 py-1 border border-slate-100 select-all">
                        {c}
                      </li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => void copyCodesList(modalCodes)} className="btn-outline w-full">
                      {copiedCodes ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                      <span>{copiedCodes ? (ar ? "تم النسخ" : "Copied") : ar ? "نسخ الكل" : "Copy All"}</span>
                    </button>
                    <button type="button" onClick={() => downloadCodes(modalCodes)} className="btn-outline w-full">
                      <Download className="h-4 w-4" />
                      <span>{ar ? "تنزيل (.txt)" : "Download .txt"}</span>
                    </button>
                  </div>
                  <button type="button" onClick={closeModal} className="btn-primary w-full">
                    {ar ? "حفظت الرموز — إغلاق" : "I Saved Them — Done"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
