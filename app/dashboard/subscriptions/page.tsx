"use client";

import { FormEvent, useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend } from "@/lib/provider-api";

type Company = { id: string; display_name: string; plan_code: string | null; subscription_status: string | null; current_period_ends_at: string | null };
type Plan = { id: string; code: string; display_name: string };

export default function SubscriptionsPage() {
  const ar = useLanguage().locale === "ar";
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [form, setForm] = useState({ tenant: "", plan_id: "", billing_cycle: "MONTHLY", key: "max_users", value: "", reason: "" });
  const [message, setMessage] = useState("");

  function load() {
    providerGet<{ data: Company[] }>("/api/v1/super/companies").then((body) => setCompanies(body.data)).catch(() => setMessage(ar ? "تعذر تحميل الشركات." : "Unable to load companies."));
    providerGet<{ data: Plan[] }>("/api/v1/super/plans").then((body) => setPlans(body.data)).catch(() => undefined);
  }
  useEffect(load, [ar]);

  async function assign(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      await providerSend(`/api/v1/super/companies/${form.tenant}/subscription`, "POST", { plan_id: form.plan_id, billing_cycle: form.billing_cycle });
      if (form.value !== "" && form.reason) {
        await providerSend(`/api/v1/super/companies/${form.tenant}/limit-overrides`, "PUT", { key: form.key, value: Number(form.value), reason: form.reason });
      }
      setMessage(ar ? "حُفظ الاشتراك." : "Subscription saved.");
      load();
    } catch {
      setMessage(ar ? "تعذر حفظ الاشتراك. قد يلزم تحقق إضافي." : "Unable to save the subscription. Extra verification may be required.");
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{ar ? "الاشتراكات" : "Subscriptions"}</h1>
      {message && <p role="status">{message}</p>}
      <ul className="space-y-2">{companies.map((company) => <li key={company.id} className="rounded border bg-white p-3">{company.display_name} · {company.plan_code ?? "—"} · {company.subscription_status ?? "—"} · {company.current_period_ends_at ?? (ar ? "بلا تاريخ" : "No end date")}</li>)}</ul>
      <form onSubmit={assign} className="grid gap-3 rounded border bg-white p-4 md:grid-cols-2">
        <select required className="input" value={form.tenant} onChange={(event) => setForm({ ...form, tenant: event.target.value })}><option value="">{ar ? "الشركة" : "Company"}</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.display_name}</option>)}</select>
        <select required className="input" value={form.plan_id} onChange={(event) => setForm({ ...form, plan_id: event.target.value })}><option value="">{ar ? "الخطة" : "Plan"}</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.display_name}</option>)}</select>
        <select className="input" value={form.billing_cycle} onChange={(event) => setForm({ ...form, billing_cycle: event.target.value })}><option>MONTHLY</option><option>ANNUAL</option></select>
        <select className="input" value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value })}><option>max_users</option><option>max_leads_per_month</option></select>
        <input className="input" placeholder={ar ? "قيمة التجاوز" : "Override value"} value={form.value} onChange={(event) => setForm({ ...form, value: event.target.value })} />
        <input className="input" placeholder={ar ? "سبب التجاوز" : "Override reason"} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
        <button className="btn-accent">{ar ? "حفظ" : "Save"}</button>
        <button type="button" className="btn-outline" onClick={() => void providerSend(`/api/v1/super/companies/${form.tenant}/subscription/renew`, "POST", {}).then(() => { setMessage(ar ? "تم التجديد." : "Renewed."); load(); }).catch(() => setMessage(ar ? "تعذر التجديد." : "Unable to renew."))}>{ar ? "تجديد" : "Renew"}</button>
        <button type="button" className="btn-outline" onClick={() => void providerSend(`/api/v1/super/companies/${form.tenant}/subscription/change-plan`, "POST", { plan_id: form.plan_id }).then(() => { setMessage(ar ? "تغيّرت الخطة دون حذف البيانات." : "Plan changed without deleting data."); load(); }).catch(() => setMessage(ar ? "تعذر تغيير الخطة." : "Unable to change the plan."))}>{ar ? "تغيير الخطة" : "Change plan"}</button>
      </form>
    </section>
  );
}
