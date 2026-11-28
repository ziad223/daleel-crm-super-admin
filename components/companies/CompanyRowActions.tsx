"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  MoreHorizontal,
  PauseCircle,
  PlayCircle,
  Archive,
  ExternalLink,
  Shield,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { CapabilityAction } from "@/components/auth/CapabilityGuard";

type Company = { id: string; status: string; display_name: string };

export default function CompanyRowActions({
  company,
  onChanged,
  isAr,
}: {
  company: Company;
  onChanged: () => void;
  isAr: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [ticket, setTicket] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [requiresTotp, setRequiresTotp] = useState(true);

  useEffect(() => {
    if (!open) return;
    void providerGet<{ data: { step_up_requires_totp?: boolean } }>("/api/v1/super/auth/me")
      .then((res) => {
        if (typeof res.data.step_up_requires_totp === "boolean") {
          setRequiresTotp(res.data.step_up_requires_totp);
        }
      })
      .catch(() => {
        /* keep strict default */
      });
  }, [open]);

  async function act(action: "SUSPEND" | "RESUME" | "ARCHIVE") {
    if (busy) return;
    setBusy(true);
    try {
      await providerSend("/api/v1/super/auth/step-up", "POST", { password, code });
      const created = await providerSend<{ data: { id?: string; status?: string } }>(
        "/api/v1/super/lifecycle-operations",
        "POST",
        { tenant_id: company.id, action, reason, ticket_reference: ticket },
        crypto.randomUUID(),
      );
      if (created.data.status === "READY" && created.data.id) {
        await providerSend(
          `/api/v1/super/lifecycle-operations/${created.data.id}/execute`,
          "POST",
          {},
        );
      }
      toast.success(
        isAr
          ? "تم تنفيذ وتسجيل إجراء دورة الحياة بنجاح."
          : "Lifecycle operation recorded successfully.",
      );
      setReason("");
      setTicket("");
      setPassword("");
      setCode("");
      setOpen(false);
      onChanged();
    } catch (caught) {
      const error = caught as ApiError;
      toast.error(
        error.message ||
          (isAr ? "تعذر تنفيذ إجراء دورة الحياة." : "Unable to complete lifecycle action."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Link
          href={`/dashboard/companies/${company.id}`}
          className="btn-outline btn-sm"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{isAr ? "إدارة" : "Manage"}</span>
        </Link>
        <CapabilityAction requiredCapabilities={["company.lifecycle.manage"]}><button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isAr ? "إجراءات دورة الحياة" : "Lifecycle actions"}
          className="btn-ghost btn-sm"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button></CapabilityAction>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 text-start whitespace-normal"
          dir={isAr ? "rtl" : "ltr"}
        >
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
                <Shield className="w-4 h-4 text-[var(--primary)]" />
                <span>
                  {isAr
                    ? `دورة حياة الشركة: ${company.display_name}`
                    : `Company Lifecycle: ${company.display_name}`}
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">
                  {isAr ? "سبب الإجراء *" : "Operation Reason *"}
                </label>
                <input
                  className="input"
                  placeholder={isAr ? "مثال: طلب العميل أو مراجعة الامتثال" : "e.g. Compliance review"}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">
                  {isAr ? "مرجع التذكرة *" : "Ticket Reference *"}
                </label>
                <input
                  className="input font-mono"
                  dir="ltr"
                  placeholder="OPS-2026-001"
                  value={ticket}
                  onChange={(event) => setTicket(event.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-600">
                    {isAr ? "كلمة مرور المنصة *" : "Platform Password *"}
                  </label>
                  <input
                    className="input"
                    type="password"
                    dir="ltr"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
                {requiresTotp ? (
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">
                      {isAr ? "رمز المصادقة *" : "TOTP Code *"}
                    </label>
                    <input
                      className="input font-mono"
                      dir="ltr"
                      placeholder="000000"
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                    />
                  </div>
                ) : (
                  <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    {isAr
                      ? "يكفي تأكيد كلمة المرور وفق سياسة الأمان الحالية."
                      : "Password confirmation only under current MFA policy."}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                {company.status === "ACTIVE" && (
                  <button
                    type="button"
                    disabled={busy || !reason || !ticket || !password || (requiresTotp && !code)}
                    onClick={() => void act("SUSPEND")}
                    className="btn-outline text-amber-700"
                  >
                    <PauseCircle className="w-4 h-4" />
                    <span>{isAr ? "تعليق الشركة" : "Suspend"}</span>
                  </button>
                )}
                {company.status === "SUSPENDED" && (
                  <button
                    type="button"
                    disabled={busy || !reason || !ticket || !password || (requiresTotp && !code)}
                    onClick={() => void act("RESUME")}
                    className="btn-primary"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>{isAr ? "استئناف التفعيل" : "Resume"}</span>
                  </button>
                )}
                {company.status !== "ARCHIVED" && (
                  <button
                    type="button"
                    disabled={busy || !reason || !ticket || !password || (requiresTotp && !code)}
                    onClick={() => void act("ARCHIVE")}
                    className="btn-danger"
                  >
                    <Archive className="w-4 h-4" />
                    <span>{isAr ? "أرشفة نهائية" : "Archive"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
