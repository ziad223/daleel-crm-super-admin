"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, RefreshCw, AlertCircle } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

type Approval = {
  id: string;
  action_key: string;
  status: string;
  reason: string;
  display_name?: string | null;
  ticket_reference?: string | null;
  expires_at?: string | null;
};

export default function ApprovalsPage() {
  const ar = useLanguage().locale === "ar";
  const [rows, setRows] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await providerGet<{ data: Approval[] }>("/api/v1/super/approvals");
      setRows(body.data);
    } catch {
      setError(
        ar ? "تعذر تحميل طلبات الموافقات." : "Unable to load governance approvals.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          icon={<ClipboardList className="h-5 w-5" />}
          title={ar ? "موافقات الحوكمة والعمليات" : "Governance Approvals"}
          subtitle={
            ar
              ? "مراجعة طلبات التأسيس، الاسترداد، ودورة الحياة الخاضعة للرقابة الثنائية."
              : "Inspect dual-control provisioning, recovery, and lifecycle approval requests."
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

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={ar ? "لا توجد موافقات معلّقة حالياً" : "No governance approvals found"}
            description={
              ar
                ? "ستظهر هنا طلبات العمليات الحساسة الخاضعة للمراجعة الثنائية فور إنشائها."
                : "Dual-control approval requests will appear here when submitted."
            }
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "نوع الإجراء" : "Action Key"}</th>
                <th>{ar ? "الهدف / الوصف" : "Target / Reason"}</th>
                <th>{ar ? "مرجع التذكرة" : "Ticket Reference"}</th>
                <th>{ar ? "الحالة" : "Status"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="font-mono text-xs font-semibold text-slate-900">
                    {row.action_key}
                  </td>
                  <td className="whitespace-normal">
                    <div className="font-semibold text-slate-800">
                      {row.display_name ?? "—"}
                    </div>
                    <div className="text-xs text-slate-500">{row.reason}</div>
                  </td>
                  <td dir="ltr" className="font-mono text-xs text-slate-600">
                    {row.ticket_reference ?? "—"}
                  </td>
                  <td>
                    <StatusBadge status={row.status} dot />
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
