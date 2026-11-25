"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, RefreshCw, AlertCircle, ShieldCheck, KeyRound } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

type Member = {
  id: string;
  email: string;
  status: string;
  mfa_enrolled: boolean;
  capabilities: Array<{ key: string }>;
};

export default function ProviderTeamPage() {
  const ar = useLanguage().locale === "ar";
  const [team, setTeam] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await providerGet<{ data: Member[] }>("/api/v1/super/team");
      setTeam(body.data);
    } catch {
      setError(
        ar
          ? "تعذر تحميل فريق مشرفي المنصة."
          : "Unable to load platform administration team.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeCount = team.filter((m) => m.status === "ACTIVE").length;
  const mfaCount = team.filter((m) => m.mfa_enrolled).length;

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          icon={<Users className="h-5 w-5" />}
          title={ar ? "مشرفو المنصة والصلاحيات" : "Platform Administrators"}
          subtitle={
            ar
              ? "عرض حسابات فريق إدارة المنصة، حالة المصادقة الثنائية، والصلاحيات المسندة لكل مشرف."
              : "Review platform administrator accounts, MFA enrollment posture, and assigned capabilities."
          }
          actions={
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="btn-outline"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span>{ar ? "تحديث" : "Refresh"}</span>
            </button>
          }
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {!loading && team.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label={ar ? "إجمالي المشرفين" : "Total Admins"}
            value={String(team.length)}
            tone="primary"
            icon={<Users className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "الحسابات النشطة" : "Active Accounts"}
            value={String(activeCount)}
            tone="emerald"
            icon={<ShieldCheck className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "مفعّلو المصادقة الثنائية" : "MFA Enrolled"}
            value={String(mfaCount)}
            tone="blue"
            icon={<KeyRound className="h-5 w-5" />}
          />
        </div>
      )}

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : team.length === 0 ? (
          <EmptyState
            title={ar ? "لا يوجد مشرفون للعرض" : "No administrators found"}
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "البريد الإلكتروني" : "Email Address"}</th>
                <th>{ar ? "الحالة" : "Status"}</th>
                <th>{ar ? "المصادقة الثنائية (MFA)" : "MFA Status"}</th>
                <th>{ar ? "الصلاحيات المسندة" : "Capabilities"}</th>
              </tr>
            </thead>
            <tbody>
              {team.map((member) => (
                <tr key={member.id}>
                  <td dir="ltr" className="font-mono text-xs font-bold text-slate-900">
                    {member.email}
                  </td>
                  <td>
                    <StatusBadge
                      status={member.status}
                      label={
                        member.status === "ACTIVE"
                          ? ar
                            ? "نشط"
                            : "Active"
                          : member.status
                      }
                      dot
                    />
                  </td>
                  <td>
                    <StatusBadge
                      variant={member.mfa_enrolled ? "success" : "neutral"}
                      label={
                        member.mfa_enrolled
                          ? ar
                            ? "مفعّلة"
                            : "Enrolled"
                          : ar
                            ? "غير مفعّلة"
                            : "Not Enrolled"
                      }
                      dot
                    />
                  </td>
                  <td className="whitespace-normal">
                    <div className="flex flex-wrap gap-1.5">
                      {member.capabilities.length === 0 ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : (
                        member.capabilities.map((cap) => (
                          <StatusBadge
                            key={cap.key}
                            variant="info"
                            label={cap.key}
                            className="font-mono"
                          />
                        ))
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
