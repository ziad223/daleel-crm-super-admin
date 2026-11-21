"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";

type Approval = { id: string; action_key: string; status: string; reason: string; display_name?: string | null };

export default function ApprovalsPage() {
  const ar = useLanguage().locale === "ar";
  const [rows, setRows] = useState<Approval[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    providerGet<{ data: Approval[] }>("/api/v1/super/approvals").then((body) => setRows(body.data)).catch(() => setError(ar ? "تعذر تحميل الموافقات." : "Unable to load approvals."));
  }, [ar]);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{ar ? "الموافقات" : "Approvals"}</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {rows.map((row) => <article key={row.id} className="rounded border bg-white p-3"><p>{row.action_key} · {row.status}</p><p>{row.display_name ?? row.reason}</p></article>)}
    </section>
  );
}
