"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";

type Member = { id: string; email: string; status: string; mfa_enrolled: boolean; capabilities: Array<{ key: string }> };

export default function ProviderTeamPage() {
  const ar = useLanguage().locale === "ar";
  const [team, setTeam] = useState<Member[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    providerGet<{ data: Member[] }>("/api/v1/super/team").then((body) => setTeam(body.data)).catch(() => setError(ar ? "تعذر تحميل الفريق." : "Unable to load the team."));
  }, [ar]);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{ar ? "فريق المزوّد" : "Provider team"}</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {team.map((member) => (
        <article key={member.id} className="rounded border bg-white p-3">
          <p dir="ltr">{member.email}</p>
          <p>{member.status} · MFA {member.mfa_enrolled ? "on" : "off"}</p>
          <p className="text-sm">{member.capabilities.map((item) => item.key).join(", ") || "—"}</p>
        </article>
      ))}
    </section>
  );
}
