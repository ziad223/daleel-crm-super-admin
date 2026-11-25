"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileSearch,
  Search,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

type EventRow = {
  id: string;
  occurred_at: string;
  event_type: string;
  outcome: string;
  target_type: string;
};

export default function AuditPage() {
  const ar = useLanguage().locale === "ar";
  const [rows, setRows] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await providerGet<{ data: EventRow[] }>("/api/v1/super/audit");
      setRows(body.data);
    } catch {
      setError(
        ar ? "تعذر تحميل سجل التدقيق الأمني." : "Unable to load the security audit log.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (outcomeFilter && row.outcome.toUpperCase() !== outcomeFilter) return false;
      if (!q) return true;
      return `${row.event_type} ${row.target_type} ${row.outcome}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, query, outcomeFilter]);

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          icon={<FileSearch className="h-5 w-5" />}
          title={ar ? "سجل التدقيق الأمني" : "Security Audit Logs"}
          subtitle={
            ar
              ? "سجل غير قابل للتعديل لكافة الأحداث الأمنية والإدارية عبر المنصة."
              : "Immutable trail of administrative, provisioning, and security events across the platform."
          }
          actions={
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="btn-outline"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>{ar ? "تحديث السجل" : "Refresh"}</span>
            </button>
          }
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 relative">
          <Search className="pointer-events-none w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            className="input ps-10"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              ar
                ? "بحث بنوع الحدث أو الكيان المستهدف…"
                : "Search by event type or target entity…"
            }
          />
        </div>

        <select
          aria-label={ar ? "تصفية حسب النتيجة" : "Filter by outcome"}
          className="input"
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value)}
        >
          <option value="">{ar ? "جميع النتائج" : "All Outcomes"}</option>
          <option value="SUCCESS">{ar ? "ناجحة (SUCCESS)" : "Success"}</option>
          <option value="DENIED">{ar ? "مرفوضة (DENIED)" : "Denied"}</option>
        </select>
      </div>

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-11 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : visibleRows.length === 0 ? (
          <EmptyState
            isSearch={Boolean(query.trim() || outcomeFilter)}
            searchQuery={query || outcomeFilter}
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "التوقيت" : "Timestamp"}</th>
                <th>{ar ? "نوع الحدث" : "Event Type"}</th>
                <th>{ar ? "الهدف" : "Target Type"}</th>
                <th>{ar ? "النتيجة" : "Outcome"}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id}>
                  <td dir="ltr" className="font-mono text-xs text-slate-500 tabular-nums">
                    {new Date(row.occurred_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-slate-900">
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
                      {row.event_type}
                    </span>
                  </td>
                  <td>
                    <StatusBadge variant="neutral" label={row.target_type} className="font-mono" />
                  </td>
                  <td>
                    <StatusBadge status={row.outcome} dot />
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
