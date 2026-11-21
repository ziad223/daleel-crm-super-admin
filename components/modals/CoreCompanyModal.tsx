"use client";

import { FormEvent, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useData } from "@/lib/context/DataContext";

export default function CoreCompanyModal() {
  const { showAddCompanyModal, setShowAddCompanyModal } = useData();
  const ar = useLanguage().locale === "ar";
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [admin, setAdmin] = useState("");
  const [email, setEmail] = useState("");
  const [initial, setInitial] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [unsettled, setUnsettled] = useState(false);
  const attempt = useRef<string | null>(null);
  if (!showAddCompanyModal) return null;

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const token = document.cookie.split("; ").find((part) => part.startsWith("XSRF-TOKEN="))?.slice(11);
      if (!token) throw new Error("csrf");
      const headers = { Accept: "application/json", "Content-Type": "application/json", "X-XSRF-TOKEN": decodeURIComponent(token) };
      const step = await fetch("/api/v1/super/auth/step-up", { method: "POST", credentials: "same-origin", cache: "no-store", headers, body: JSON.stringify({ password, code }) });
      if (!step.ok) throw new Error(`http:${step.status}`);
      if (!attempt.current) attempt.current = crypto.randomUUID();
      setUnsettled(true);
      const response = await fetch("/api/v1/super/companies", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { ...headers, "Idempotency-Key": attempt.current }, body: JSON.stringify({ display_name: name, slug, timezone: "Africa/Cairo", first_admin_email: email, first_admin_display_name: admin, initial_password: initial }) });
      if (!response.ok) throw new Error(`http:${response.status}`);
      attempt.current = null; setUnsettled(false); setPassword(""); setCode(""); setInitial("");
      window.dispatchEvent(new Event("daleel-companies-refresh"));
      setMessage(ar ? "أُنشئت الشركة. يجب تفعيل حساب المدير الأول." : "Company created. The first administrator must activate their account.");
    } catch (error) {
      const status = error instanceof Error ? error.message : "";
      const messages: Record<string, [string, string]> = {
        "http:401": ["انتهت الجلسة أو تعذر التحقق؛ سجّل الدخول مجددًا.", "Session or verification failed; sign in again."],
        "http:403": ["لا تملك صلاحية تنفيذ الطلب أو يلزم تحقق جديد.", "You are not authorized or a new verification is required."],
        "http:409": ["تعارض الطلب مع عملية سابقة.", "The request conflicts with an earlier operation."],
        "http:422": ["تحقق من بيانات الشركة والمدير.", "Check the company and administrator details."],
        "http:429": ["محاولات كثيرة؛ حاول لاحقًا.", "Too many attempts; try again later."],
        "http:503": ["الخدمة غير متاحة حاليًا.", "The service is currently unavailable."],
      };
      const fallback: [string, string] = ["تعذر إتمام الطلب؛ تحقق من الاتصال.", "The request could not be completed; check the connection."];
      setMessage((messages[status] ?? fallback)[ar ? 0 : 1]);
    } finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" dir={ar ? "rtl" : "ltr"}>
    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
      <div className="flex justify-between"><h2 className="text-xl font-bold">{ar ? "إنشاء شركة" : "Create company"}</h2><button type="button" disabled={busy || unsettled} onClick={() => { setInitial(""); setPassword(""); setCode(""); setShowAddCompanyModal(false); }}>×</button></div>
      {unsettled && <p role="status" className="mt-2 text-sm">{ar ? "نتيجة الإنشاء غير محسومة. أعد المحاولة بنفس البيانات بعد الحصول على رمز جديد." : "Creation is unresolved. Retry the same data with a new verification code."}</p>}
      {message && <p role="status" className="my-3 text-sm">{message}</p>}
      <form onSubmit={submit} className="mt-4 space-y-3">
        {[[ar ? "اسم الشركة" : "Company name", name, setName, "text"], [ar ? "النطاق الفرعي" : "Subdomain", slug, setSlug, "text"], [ar ? "اسم المدير" : "Administrator name", admin, setAdmin, "text"], [ar ? "بريد المدير" : "Administrator email", email, setEmail, "email"], [ar ? "كلمة المرور الأولية" : "Initial password", initial, setInitial, "password"], [ar ? "كلمة مرور المنصة" : "Platform password", password, setPassword, "password"], [ar ? "رمز المصادقة" : "Authenticator code", code, setCode, "text"]].map(([label, value, setter, type], index) => <label key={label as string} className="block text-sm">{label as string}<input required disabled={busy || (unsettled && index < 5)} type={type as string} className="mt-1 w-full rounded border p-2" value={value as string} onChange={(event) => { if (index < 5) attempt.current = null; (setter as (value: string) => void)(event.target.value); }} /></label>)}
        <button disabled={busy} className="w-full rounded bg-emerald-700 p-3 text-white disabled:opacity-50">{ar ? "تحقق وأنشئ" : "Verify and create"}</button>
      </form>
    </div>
  </div>;
}
