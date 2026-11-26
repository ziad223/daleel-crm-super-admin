"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
  Power,
  Globe,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";

type BroadcastItem = {
  id: string;
  title_ar: string;
  title_en: string;
  body_ar: string;
  body_en: string;
  severity: "INFO" | "SUCCESS" | "WARNING" | "CRITICAL";
  target_scope: "ALL" | "PLAN";
  target_plan_id: string | null;
  target_plan_name: string | null;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

type PlanOption = { id: string; code: string; display_name: string };

export default function ProviderBroadcastsPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const [items, setItems] = useState<BroadcastItem[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [bodyAr, setBodyAr] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [severity, setSeverity] = useState<"INFO" | "SUCCESS" | "WARNING" | "CRITICAL">("INFO");
  const [targetScope, setTargetScope] = useState<"ALL" | "PLAN">("ALL");
  const [targetPlanId, setTargetPlanId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, pRes] = await Promise.all([
        providerGet<{ data: BroadcastItem[] }>("/api/v1/provider/broadcasts"),
        providerGet<{ data: PlanOption[] }>("/api/v1/provider/plans").catch(() => ({ data: [] as PlanOption[] })),
      ]);
      setItems(bRes.data ?? []);
      setPlans(pRes.data ?? []);
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر تحميل التعميمات.", "Failed to load broadcasts."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await providerSend("/api/v1/provider/broadcasts", "POST", {
        title_ar: titleAr.trim(),
        title_en: titleEn.trim(),
        body_ar: bodyAr.trim(),
        body_en: bodyEn.trim(),
        severity,
        target_scope: targetScope,
        target_plan_id: targetScope === "PLAN" ? targetPlanId : null,
        is_active: true,
        starts_at: startsAt || null,
        ends_at: endsAt || null,
      });
      toast.success(t("تم نشر التعميم بنجاح.", "System broadcast published."));
      setIsModalOpen(false);
      setTitleAr("");
      setTitleEn("");
      setBodyAr("");
      setBodyEn("");
      await load();
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر نشر التعميم.", "Failed to publish broadcast."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(item: BroadcastItem) {
    if (busy) return;
    setBusy(true);
    try {
      await providerSend(`/api/v1/provider/broadcasts/${item.id}`, "PATCH", {
        is_active: !item.is_active,
      });
      toast.success(t("تم تحديث حالة التعميم.", "Broadcast status updated."));
      await load();
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر التحديث.", "Update failed."));
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item: BroadcastItem) {
    if (busy) return;
    if (!window.confirm(t("حذف هذا التعميم نهائيًا؟", "Delete this announcement permanently?"))) return;
    setBusy(true);
    try {
      await providerSend(`/api/v1/provider/broadcasts/${item.id}`, "DELETE");
      toast.success(t("تم حذف التعميم.", "Broadcast deleted."));
      await load();
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر الحذف.", "Delete failed."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          icon={<Megaphone className="w-5 h-5" />}
          title={t("التعميمات والإعلانات العامة للمنصة", "System Broadcasts & Announcements")}
          subtitle={t(
            "نشر تنبيهات الصيانة والتحديثات الجديدة لجميع الشركات أو لشركات باقة محددة باللغتين العربية والإنجليزية.",
            "Publish bilingual platform announcements to all companies or target a specific subscription tier.",
          )}
          actions={
            <>
              <button type="button" onClick={() => void load()} disabled={loading} className="btn-outline">
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                <span>{t("تحديث", "Refresh")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTargetPlanId(plans[0]?.id ?? "");
                  setIsModalOpen(true);
                }}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>{t("تعميم جديد", "New Broadcast")}</span>
              </button>
            </>
          }
        />
      </div>

      <div className="space-y-4">
        {items.length === 0 && !loading ? (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
            <EmptyState
              title={t("لا توجد تعميمات منشورة حاليًا", "No system broadcasts published")}
              description={t(
                "أنشئ تعميمًا لإبلاغ الشركات بمواعيد الصيانة أو المزايا الجديدة.",
                "Create a broadcast banner to notify active workspaces about releases or maintenance.",
              )}
            />
          </div>
        ) : (
          items.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-start"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    variant={
                      b.severity === "CRITICAL"
                        ? "danger"
                        : b.severity === "WARNING"
                          ? "warning"
                          : b.severity === "SUCCESS"
                            ? "success"
                            : "info"
                    }
                    label={b.severity}
                  />
                  <StatusBadge
                    variant={b.is_active ? "success" : "neutral"}
                    label={b.is_active ? t("نشط", "Active") : t("متوقف", "Inactive")}
                    dot
                  />
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    <Globe className="w-3 h-3" />
                    <span>
                      {b.target_scope === "ALL"
                        ? t("جميع الشركات", "All Companies")
                        : `${t("باقة:", "Plan:")} ${b.target_plan_name ?? b.target_plan_id}`}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div dir="rtl" className="rounded-xl bg-slate-50 p-3 text-right">
                    <div className="font-bold text-sm text-slate-900">{b.title_ar}</div>
                    <p className="text-xs text-slate-600 mt-1">{b.body_ar}</p>
                  </div>
                  <div dir="ltr" className="rounded-xl bg-slate-50 p-3 text-left">
                    <div className="font-bold text-sm text-slate-900">{b.title_en}</div>
                    <p className="text-xs text-slate-600 mt-1">{b.body_en}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void toggleActive(b)}
                  className="btn-outline btn-sm"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{b.is_active ? t("إيقاف", "Disable") : t("تفعيل", "Enable")}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeItem(b)}
                  className="btn-outline btn-sm text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => !busy && setIsModalOpen(false)}
        title={t("نشر تعميم جديد للشركات", "Publish System Broadcast")}
        maxWidth="2xl"
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="العنوان بالعربية" htmlFor="bc-tar" required>
              <input id="bc-tar" required dir="rtl" className="input" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
            </FormField>
            <FormField label="English Title" htmlFor="bc-ten" required>
              <input id="bc-ten" required dir="ltr" className="input" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="نص التعميم بالعربية" htmlFor="bc-bar" required>
              <textarea id="bc-bar" required rows={3} dir="rtl" className="input" value={bodyAr} onChange={(e) => setBodyAr(e.target.value)} />
            </FormField>
            <FormField label="English Announcement Body" htmlFor="bc-ben" required>
              <textarea id="bc-ben" required rows={3} dir="ltr" className="input" value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label={t("مستوى الأهمية", "Severity")} htmlFor="bc-sev">
              <select
                id="bc-sev"
                className="input"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as BroadcastItem["severity"])}
              >
                <option value="INFO">INFO</option>
                <option value="SUCCESS">SUCCESS</option>
                <option value="WARNING">WARNING</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </FormField>

            <FormField label={t("نطاق الاستهداف", "Target Scope")} htmlFor="bc-scope">
              <select
                id="bc-scope"
                className="input"
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value as "ALL" | "PLAN")}
              >
                <option value="ALL">{t("جميع الشركات", "All Companies")}</option>
                <option value="PLAN">{t("باقة محددة", "Specific Plan")}</option>
              </select>
            </FormField>

            {targetScope === "PLAN" && (
              <FormField label={t("الباقة المستهدفة", "Target Plan")} htmlFor="bc-plan" required>
                <select id="bc-plan" required className="input" value={targetPlanId} onChange={(e) => setTargetPlanId(e.target.value)}>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} ({p.code})
                    </option>
                  ))}
                </select>
              </FormField>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={t("يبدأ العرض من (اختياري)", "Starts At (Optional)")} htmlFor="bc-start">
              <input id="bc-start" type="datetime-local" dir="ltr" className="input" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </FormField>
            <FormField label={t("ينتهي العرض في (اختياري)", "Ends At (Optional)")} htmlFor="bc-end">
              <input id="bc-end" type="datetime-local" dir="ltr" className="input" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">
              {t("إلغاء", "Cancel")}
            </button>
            <button type="submit" disabled={busy} className="btn-primary">
              <span>{busy ? t("جارٍ النشر...", "Publishing...") : t("نشر التعميم", "Publish Broadcast")}</span>
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
