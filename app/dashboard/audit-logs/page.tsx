"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";

type EventRow = { id: string; occurred_at: string; event_type: string; outcome: string; target_type: string };

export default function AuditPage() {
  const ar = useLanguage().locale === "ar";
  const [rows, setRows] = useState<EventRow[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    providerGet<{ data: EventRow[] }>("/api/v1/super/audit").then((body) => setRows(body.data)).catch(() => setError(ar ? "تعذر تحميل السجل." : "Unable to load the audit log."));
  }, [ar]);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{ar ? "سجل التدقيق" : "Audit log"}</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <ul className="space-y-2">{rows.map((row) => <li key={row.id} className="rounded border bg-white p-3">{row.occurred_at} · {row.event_type} · {row.outcome}</li>)}</ul>
    </section>
  );
}
