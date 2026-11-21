"use client";

import { useState } from "react";
import Link from "next/link";
import { MoreHorizontal, PauseCircle, PlayCircle, Archive } from "lucide-react";
import { providerSend, type ApiError } from "@/lib/provider-api";

type Company = { id: string; status: string; display_name: string };

export default function CompanyRowActions({ company, onChanged, isAr }: { company: Company; onChanged: () => void; isAr: boolean }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const [ticket, setTicket] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");

  async function act(action: "SUSPEND" | "RESUME" | "ARCHIVE") {
    setMessage("");
    try {
      await providerSend("/api/v1/super/auth/step-up", "POST", { password, code });
      const created = await providerSend<{ data: { id?: string; status?: string } }>(
        "/api/v1/super/lifecycle-operations",
        "POST",
        { tenant_id: company.id, action, reason, ticket_reference: ticket },
        crypto.randomUUID(),
      );
      if (created.data.status === "READY" && created.data.id) {
        await providerSend(`/api/v1/super/lifecycle-operations/${created.data.id}/execute`, "POST", {});
      }
      setMessage(isAr ? "سُجّل طلب دورة الحياة." : "The lifecycle request was recorded.");
      onChanged();
    } catch (caught) {
      const error = caught as ApiError;
      setMessage(error.message || (isAr ? "تعذر تنفيذ الطلب." : "The request could not be completed."));
    } finally {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} className="p-1.5 hover:bg-slate-100 rounded-lg"><MoreHorizontal className="w-4 h-4" /></button>
      {open && (
        <div className="absolute z-20 mt-1 w-64 rounded-lg border bg-white p-3 shadow-xl">
          <Link className="block py-1 text-sm" href={`/dashboard/companies/${company.id}`}>{isAr ? "التفاصيل" : "Details"}</Link>
          <input className="input mt-2 w-full" placeholder={isAr ? "السبب" : "Reason"} value={reason} onChange={(event) => setReason(event.target.value)} />
          <input className="input mt-2 w-full" placeholder={isAr ? "مرجع التذكرة" : "Ticket reference"} value={ticket} onChange={(event) => setTicket(event.target.value)} />
          <input className="input mt-2 w-full" type="password" placeholder={isAr ? "كلمة مرور المنصة" : "Platform password"} value={password} onChange={(event) => setPassword(event.target.value)} />
          <input className="input mt-2 w-full" placeholder={isAr ? "رمز المصادقة" : "Authenticator code"} value={code} onChange={(event) => setCode(event.target.value)} />
          <div className="mt-2 flex flex-col gap-1 text-sm">
            {company.status === "ACTIVE" && <button type="button" onClick={() => void act("SUSPEND")}><PauseCircle className="inline w-4 h-4" /> {isAr ? "تعليق" : "Suspend"}</button>}
            {company.status === "SUSPENDED" && <button type="button" onClick={() => void act("RESUME")}><PlayCircle className="inline w-4 h-4" /> {isAr ? "استئناف" : "Resume"}</button>}
            {company.status !== "ARCHIVED" && <button type="button" onClick={() => void act("ARCHIVE")}><Archive className="inline w-4 h-4" /> {isAr ? "أرشفة" : "Archive"}</button>}
          </div>
        </div>
      )}
      {message && <p className="mt-1 max-w-xs text-xs text-slate-600">{message}</p>}
    </div>
  );
}
