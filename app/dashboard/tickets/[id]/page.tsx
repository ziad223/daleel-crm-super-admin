"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Send,
  Lock,
  Paperclip,
  Building2,
  Terminal,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";

type AttachmentItem = {
  id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  url: string;
};

type TicketMessage = {
  id: string;
  sender_type: "TENANT_STAFF" | "PROVIDER_SUPPORT";
  sender_name: string;
  body: string;
  is_internal: boolean;
  attachments: AttachmentItem[];
  created_at: string;
};

type TicketDetail = {
  id: string;
  ticket_number: string;
  tenant_id: string;
  tenant_display_name: string;
  tenant_slug: string;
  tenant_is_demo: boolean;
  requester_name: string;
  requester_email: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  assigned_provider_user_id: string | null;
  assignee_name: string | null;
  diagnostic_context: Record<string, string>;
  messages: TicketMessage[];
  provider_team: Array<{ id: string; display_name: string; email: string }>;
  created_at: string;
  updated_at: string;
};

export default function ProviderTicketDetailPage() {
  const params = useParams<{ id: string }>();
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [replyMode, setReplyMode] = useState<"PUBLIC" | "INTERNAL">("PUBLIC");
  const [replyBody, setReplyBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await providerGet<{ data: TicketDetail }>(`/api/v1/provider/tickets/${params.id}`);
      setTicket(res.data);
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر تحميل التذكرة.", "Failed to load ticket."));
    } finally {
      setLoading(false);
    }
  }, [params.id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function patchTicket(patch: Record<string, unknown>) {
    if (!ticket || busy) return;
    setBusy(true);
    try {
      const res = await providerSend<{ data: TicketDetail }>(
        `/api/v1/provider/tickets/${ticket.id}`,
        "PATCH",
        patch,
      );
      setTicket(res.data);
      toast.success(t("تم تحديث بيانات التذكرة.", "Ticket updated."));
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر التحديث.", "Update failed."));
    } finally {
      setBusy(false);
    }
  }

  async function submitReply(e: FormEvent) {
    e.preventDefault();
    if (!ticket || busy || !replyBody.trim()) return;
    setBusy(true);
    try {
      let payload: unknown;
      if (files.length > 0) {
        const fd = new FormData();
        fd.append("body", replyBody.trim());
        fd.append("is_internal", replyMode === "INTERNAL" ? "1" : "0");
        for (const f of files) {
          fd.append("attachments[]", f);
        }
        payload = fd;
      } else {
        payload = {
          body: replyBody.trim(),
          is_internal: replyMode === "INTERNAL",
        };
      }

      const res = await providerSend<{ data: TicketDetail }>(
        `/api/v1/provider/tickets/${ticket.id}/messages`,
        "POST",
        payload,
      );
      setTicket(res.data);
      setReplyBody("");
      setFiles([]);
      if (fileRef.current) fileRef.current.value = "";
      toast.success(
        replyMode === "INTERNAL"
          ? t("تمت إضافة الملاحظة الداخلية للفريق.", "Internal team note saved.")
          : t("تم إرسال الرد إلى الشركة.", "Public reply sent to company."),
      );
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر إرسال الرد.", "Failed to send message."));
    } finally {
      setBusy(false);
    }
  }

  if (loading || !ticket) {
    return <div className="stat-card h-72 animate-pulse" />;
  }

  const BackIcon = ar ? ArrowRight : ArrowLeft;

  return (
    <section className="space-y-6 text-start">
      {/* Header Bar */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/dashboard/tickets" className="btn-outline btn-sm">
              <BackIcon className="w-4 h-4" />
              <span>{t("القائمة", "Back")}</span>
            </Link>
            <span className="font-mono text-sm font-bold text-slate-500">{ticket.ticket_number}</span>
            <StatusBadge status={ticket.status} dot />
          </div>
          <h1 className="text-xl font-bold text-slate-900">{ticket.subject}</h1>
        </div>

        <Link
          href={`/dashboard/companies/${ticket.tenant_id}`}
          className="btn-outline btn-sm inline-flex items-center gap-1.5"
        >
          <Building2 className="w-4 h-4" />
          <span>{ticket.tenant_display_name}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left / Main Conversation Thread */}
        <div className="lg:col-span-2 space-y-5">
          <div className="space-y-4">
            {ticket.messages.map((msg) => {
              const isProvider = msg.sender_type === "PROVIDER_SUPPORT";
              const isInternal = msg.is_internal;
              return (
                <div
                  key={msg.id}
                  className={`rounded-2xl border p-5 space-y-3 ${
                    isInternal
                      ? "border-amber-300 bg-amber-50/70"
                      : isProvider
                        ? "border-blue-200 bg-blue-50/30"
                        : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{msg.sender_name}</span>
                      {isInternal ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-950">
                          <Lock className="w-3 h-3" />
                          <span>{t("ملاحظة داخلية (مخفية عن الشركة)", "Internal Note (Hidden from Company)")}</span>
                        </span>
                      ) : (
                        <StatusBadge
                          variant={isProvider ? "info" : "neutral"}
                          label={isProvider ? t("فريق الدعم", "Support Team") : t("ممثل الشركة", "Company Staff")}
                        />
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Date(msg.created_at).toLocaleString(ar ? "ar-SA" : "en-US")}
                    </span>
                  </div>

                  <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">{msg.body}</p>

                  {msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-2">
                      {msg.attachments.map((att) => (
                        <a
                          key={att.id}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="group block rounded-xl border border-slate-200 bg-white p-2 hover:border-blue-400 transition-colors"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={att.url}
                            alt={att.original_name}
                            className="h-24 w-36 object-cover rounded-lg"
                          />
                          <div className="mt-1 text-[11px] text-slate-600 truncate max-w-[9rem]">
                            {att.original_name}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Dual Reply Composer */}
          <form
            onSubmit={(e) => void submitReply(e)}
            className={`rounded-2xl border p-5 shadow-sm space-y-4 ${
              replyMode === "INTERNAL" ? "border-amber-300 bg-amber-50/50" : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setReplyMode("PUBLIC")}
                className={`rounded-xl px-4 py-2 text-xs font-bold border cursor-pointer ${
                  replyMode === "PUBLIC"
                    ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {t("رد عام يظهر للشركة", "Public Reply to Company")}
              </button>
              <button
                type="button"
                onClick={() => setReplyMode("INTERNAL")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border cursor-pointer ${
                  replyMode === "INTERNAL"
                    ? "bg-amber-600 text-white border-amber-600"
                    : "bg-white text-amber-800 border-amber-200"
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{t("ملاحظة داخلية لفريق المنصة فقط", "Internal Team Note")}</span>
              </button>
            </div>

            <textarea
              required
              rows={4}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder={
                replyMode === "INTERNAL"
                  ? t("اكتب ملاحظة داخلية خاصة بفريق المنصة (محمية بـ RLS ولن تظهر للشركة أبدًا)...", "Write a private internal note (DB-isolated from the company)...")
                  : t("اكتب ردك الرسمي لموظف الشركة...", "Write your reply to the company requester...")
              }
              className="input bg-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 3))}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="btn-outline btn-sm"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>
                    {files.length > 0
                      ? `${files.length} ${t("صور مرفقة", "screenshots")}`
                      : t("إرفاق لقطة شاشة (حتى 3)", "Attach Screenshot")}
                  </span>
                </button>
              </div>

              <button type="submit" disabled={busy || !replyBody.trim()} className="btn-primary">
                <Send className="w-4 h-4" />
                <span>
                  {busy
                    ? t("جارٍ الإرسال...", "Sending...")
                    : replyMode === "INTERNAL"
                      ? t("حفظ الملاحظة الداخلية", "Save Internal Note")
                      : t("إرسال الرد للشركة", "Send Public Reply")}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Sidebar: Controls + Non-PII Diagnostic Card */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">{t("إدارة حالة التذكرة", "Ticket Triage Controls")}</h3>

            <FormField label={t("الحالة", "Status")} htmlFor="tk-status">
              <select
                id="tk-status"
                disabled={busy}
                className="input"
                value={ticket.status}
                onChange={(e) => void patchTicket({ status: e.target.value })}
              >
                <option value="OPEN">{t("مفتوحة (OPEN)", "Open")}</option>
                <option value="IN_PROGRESS">{t("قيد المعالجة (IN_PROGRESS)", "In Progress")}</option>
                <option value="WAITING_CUSTOMER">{t("بانتظار العميل (WAITING_CUSTOMER)", "Waiting Customer")}</option>
                <option value="RESOLVED">{t("تم الحل (RESOLVED)", "Resolved")}</option>
                <option value="CLOSED">{t("مغلقة (CLOSED)", "Closed")}</option>
              </select>
            </FormField>

            <FormField label={t("الأولوية", "Priority")} htmlFor="tk-prio">
              <select
                id="tk-prio"
                disabled={busy}
                className="input"
                value={ticket.priority}
                onChange={(e) => void patchTicket({ priority: e.target.value })}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </FormField>

            <FormField label={t("المسؤول المعين", "Assigned Specialist")} htmlFor="tk-assign">
              <select
                id="tk-assign"
                disabled={busy}
                className="input"
                value={ticket.assigned_provider_user_id ?? ""}
                onChange={(e) => void patchTicket({ assigned_provider_user_id: e.target.value || null })}
              >
                <option value="">{t("غير معين", "Unassigned")}</option>
                {ticket.provider_team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="pt-3 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
              <div>
                <span className="font-semibold text-slate-800">{t("مقدم الطلب:", "Requester:")}</span>{" "}
                {ticket.requester_name}
              </div>
              <div className="font-mono">{ticket.requester_email}</div>
              <div>
                <span className="font-semibold text-slate-800">{t("التصنيف:", "Category:")}</span> {ticket.category}
              </div>
            </div>
          </div>

          {/* Non-PII Technical Diagnostic Context */}
          <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <Terminal className="w-4 h-4" />
              <span>{t("بيانات التشخيص التقنية (خالية من PII)", "Non-PII Diagnostic Context")}</span>
            </div>
            <div className="space-y-2 text-xs font-mono">
              {Object.entries(ticket.diagnostic_context).length === 0 ? (
                <div className="text-slate-400">{t("لا توجد بيانات تشخيص إضافية.", "No diagnostic metadata.")}</div>
              ) : (
                Object.entries(ticket.diagnostic_context).map(([k, v]) => (
                  <div key={k} className="border-b border-white/10 pb-1.5">
                    <div className="text-slate-400 text-[10px]">{k}</div>
                    <div className="text-slate-100 break-all" dir="ltr">
                      {v}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
