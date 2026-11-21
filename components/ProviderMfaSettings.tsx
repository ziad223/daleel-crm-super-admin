"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { getProviderMfaStatus, startProviderMfaEnrollment, confirmProviderMfaEnrollment, ProviderMfaSettingsError } from "@/lib/provider-mfa-settings";
import { useLanguage } from "@/lib/i18n/LanguageContext";

type Stage = "loading" | "ready" | "password" | "confirm" | "codes" | "enrolled" | "error";

function message(error: unknown, ar: boolean): string {
  const code = error instanceof ProviderMfaSettingsError ? error.code : "unavailable";
  const english = { unauthorized: "Sign in again to manage MFA.", csrf: "Security verification failed. Refresh and try again.", invalid: "Check the entered value and try again.", retry: "Too many attempts. Please wait before retrying.", unavailable: "Security settings are temporarily unavailable." };
  const arabic = { unauthorized: "سجّل الدخول مجدداً لإدارة المصادقة الثنائية.", csrf: "فشل التحقق الأمني. حدّث الصفحة ثم حاول مجدداً.", invalid: "تحقق من القيمة المدخلة ثم حاول مجدداً.", retry: "كثرت المحاولات. انتظر قبل إعادة المحاولة.", unavailable: "إعدادات الأمان غير متاحة مؤقتاً." };
  return (ar ? arabic : english)[code];
}

export default function ProviderMfaSettings() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const [stage, setStage] = useState<Stage>("loading");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  const clearSensitive = () => { setPassword(""); setCode(""); setSecret(""); setQr(""); };
  useEffect(() => { void getProviderMfaStatus().then((state) => setStage(state === "ENROLLED" ? "enrolled" : "ready")).catch((error) => { setNotice(message(error, ar)); setStage("error"); }); }, [ar]);
  useEffect(() => () => clearSensitive(), []);

  async function start(event: React.FormEvent) {
    event.preventDefault(); setNotice("");
    try {
      const setup = await startProviderMfaEnrollment(password);
      const dataUrl = await QRCode.toDataURL(setup.otpauthUri, { errorCorrectionLevel: "M", margin: 1, width: 224 });
      setSecret(setup.secret); setQr(dataUrl); setPassword(""); setStage("confirm");
    } catch (error) { clearSensitive(); setNotice(message(error, ar)); setStage("error"); }
  }
  async function confirm(event: React.FormEvent) {
    event.preventDefault(); setNotice("");
    try { const codes = await confirmProviderMfaEnrollment(code); clearSensitive(); setRecoveryCodes(codes); setStage("codes"); }
    catch (error) { setCode(""); setNotice(message(error, ar)); }
  }
  const labels = ar ? { title: "المصادقة الثنائية", enabled: "المصادقة الثنائية مفعّلة", start: "إعداد تطبيق المصادقة", password: "أدخل كلمة مرورك للمتابعة", continue: "متابعة", code: "رمز تطبيق المصادقة", confirm: "تأكيد وتسجيل الخروج", manual: "أو أدخل المفتاح يدوياً", recovery: "احفظ رموز الاستعادة الآن؛ لن تُعرض مرة أخرى.", done: "فهمت، سجّل دخولي مجدداً", retry: "إعادة المحاولة" } : { title: "Two-factor authentication", enabled: "Two-factor authentication is enabled", start: "Set up an authenticator app", password: "Enter your password to continue", continue: "Continue", code: "Authenticator code", confirm: "Confirm and sign out", manual: "Or enter this key manually", recovery: "Save these recovery codes now; they will not be shown again.", done: "I saved them; sign in again", retry: "Try again" };
  return <section dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-xl space-y-5 rounded-2xl bg-white p-6 shadow-sm">
    <div><h1 className="text-2xl font-bold">{labels.title}</h1><p className="mt-1 text-sm text-slate-600">{ar ? "الرمز مطلوب فقط بعد تفعيل العامل." : "A code is required only after this factor is enabled."}</p></div>
    {notice && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{notice}</p>}
    {stage === "loading" && <p className="text-sm text-slate-600">{ar ? "جارٍ التحميل…" : "Loading…"}</p>}
    {stage === "enrolled" && <p className="rounded bg-emerald-50 p-3 text-sm text-emerald-700">{labels.enabled}</p>}
    {(stage === "ready" || stage === "password") && <form onSubmit={start} className="space-y-4"><label className="block text-sm">{labels.password}<input className="mt-1 w-full rounded border p-3" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label><button className="w-full rounded bg-slate-900 p-3 text-white">{stage === "ready" ? labels.start : labels.continue}</button></form>}
    {stage === "confirm" && <form onSubmit={confirm} className="space-y-4"><Image src={qr} alt={ar ? "رمز QR لإعداد تطبيق المصادقة" : "QR code for authenticator setup"} width={224} height={224} unoptimized className="mx-auto" /><p className="break-all rounded bg-slate-50 p-3 font-mono text-sm"><span className="font-sans text-slate-600">{labels.manual}: </span>{secret}</p><label className="block text-sm">{labels.code}<input className="mt-1 w-full rounded border p-3" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} /></label><button className="w-full rounded bg-slate-900 p-3 text-white">{labels.confirm}</button></form>}
    {stage === "codes" && <div className="space-y-4"><p className="text-sm text-amber-800">{labels.recovery}</p><ul className="grid grid-cols-2 gap-2 rounded bg-slate-50 p-4 font-mono text-sm">{recoveryCodes.map((value) => <li key={value}>{value}</li>)}</ul><button className="w-full rounded bg-slate-900 p-3 text-white" onClick={() => { setRecoveryCodes([]); window.location.assign("/login"); }}>{labels.done}</button></div>}
    {stage === "error" && <button className="rounded bg-slate-900 px-4 py-2 text-white" onClick={() => { setNotice(""); setStage("ready"); }}>{labels.retry}</button>}
  </section>;
}
