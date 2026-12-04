"use client";

import React from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export type StatusBadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral";

export interface StatusBadgeProps {
  status?: string | null;
  variant?: StatusBadgeVariant;
  label?: React.ReactNode;
  dot?: boolean;
  className?: string;
}

const VARIANT_CLASSES: Record<StatusBadgeVariant, string> = {
  success: "badge badge-success",
  warning: "badge badge-warning",
  danger: "badge badge-danger",
  info: "badge badge-info",
  neutral: "badge badge-neutral",
};

const DOT_CLASSES: Record<StatusBadgeVariant, string> = {
  success: "bg-emerald-600",
  warning: "bg-amber-600",
  danger: "bg-rose-600",
  info: "bg-indigo-600",
  neutral: "bg-slate-400",
};

const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  ACTIVE: { ar: "نشط", en: "Active" },
  TRIAL: { ar: "تجريبي", en: "Trial" },
  GRACE: { ar: "فترة سماح", en: "Grace" },
  PAST_DUE: { ar: "متأخر السداد", en: "Past Due" },
  SUSPENDED: { ar: "معلّق", en: "Suspended" },
  EXPIRED: { ar: "منتهي", en: "Expired" },
  CANCELLED: { ar: "ملغي", en: "Cancelled" },
  CANCELED: { ar: "ملغي", en: "Cancelled" },
  PAID: { ar: "مدفوعة", en: "Paid" },
  PARTIALLY_PAID: { ar: "مدفوعة جزئيًا", en: "Partially Paid" },
  PARTIAL: { ar: "مدفوعة جزئيًا", en: "Partially Paid" },
  UNPAID: { ar: "غير مدفوعة", en: "Unpaid" },
  ISSUED: { ar: "صادرة", en: "Issued" },
  SENT: { ar: "مرسل", en: "Sent" },
  OVERDUE: { ar: "متأخرة", en: "Overdue" },
  VOID: { ar: "ملغاة", en: "Void" },
  DRAFT: { ar: "مسودة", en: "Draft" },
  OPEN: { ar: "مفتوحة", en: "Open" },
  IN_PROGRESS: { ar: "قيد المعالجة", en: "In Progress" },
  WAITING_CUSTOMER: { ar: "بانتظار رد العميل", en: "Awaiting Customer" },
  AWAITING_CUSTOMER: { ar: "بانتظار رد العميل", en: "Awaiting Customer" },
  RESOLVED: { ar: "محلولة", en: "Resolved" },
  CLOSED: { ar: "مغلقة", en: "Closed" },
  PENDING: { ar: "قيد الانتظار", en: "Pending" },
  PENDING_APPROVAL: { ar: "بانتظار الموافقة", en: "Pending Approval" },
  PENDING_FIRST_PASSWORD_CHANGE: { ar: "بانتظار تعيين كلمة المرور", en: "Pending Password Setup" },
  APPROVED: { ar: "مقبول", en: "Approved" },
  ACCEPTED: { ar: "مقبول", en: "Accepted" },
  REJECTED: { ar: "مرفوض", en: "Rejected" },
  SUCCESS: { ar: "ناجح", en: "Success" },
  SUCCEEDED: { ar: "ناجح", en: "Succeeded" },
  FAILED: { ar: "فشل", en: "Failed" },
  FAILURE: { ar: "فشل", en: "Failed" },
  DENIED: { ar: "مرفوض", en: "Denied" },
  OPTIONAL: { ar: "اختيارية", en: "Optional" },
  REQUIRED: { ar: "إلزامية", en: "Required" },
  DISABLED: { ar: "معطّلة", en: "Disabled" },
  INACTIVE: { ar: "غير نشط", en: "Inactive" },
  CONVERTED: { ar: "محوّل لفاتورة", en: "Converted" },
  COMPLETED: { ar: "مكتمل", en: "Completed" },
  ENROLLED: { ar: "مفعّلة", en: "Enrolled" },
  REVOKED: { ar: "ملغاة", en: "Revoked" },
  RETIRED: { ar: "مؤرشفة", en: "Retired" },
  CRITICAL: { ar: "حرج", en: "Critical" },
  WARNING: { ar: "تحذير", en: "Warning" },
  INFO: { ar: "معلومة", en: "Info" },
};

const RAW_CODE_PATTERN = /^[A-Z][A-Z0-9_]*$/;

export function resolveStatusVariant(status?: string | null): StatusBadgeVariant {
  const key = (status ?? "").trim().toUpperCase();
  switch (key) {
    case "ACTIVE":
    case "PAID":
    case "ACCEPTED":
    case "WON":
    case "ENROLLED":
    case "SUCCEEDED":
    case "SUCCESS":
    case "COMPLETED":
    case "APPROVED":
    case "REQUIRED":
    case "CONVERTED":
    case "RESOLVED":
    case "DEMO_CREATED":
      return "success";
    case "PENDING":
    case "PENDING_APPROVAL":
    case "PENDING_FIRST_PASSWORD_CHANGE":
    case "PARTIALLY_PAID":
    case "PARTIAL":
    case "UNPAID":
    case "ISSUED":
    case "SENT":
    case "SUSPENDED":
    case "OPTIONAL":
    case "IN_PROGRESS":
    case "CONTACTED":
    case "GRACE":
    case "PAST_DUE":
    case "WAITING_CUSTOMER":
    case "AWAITING_CUSTOMER":
    case "QUOTED":
    case "WARNING":
      return "warning";
    case "REJECTED":
    case "REVOKED":
    case "VOID":
    case "EXPIRED":
    case "CANCELLED":
    case "CANCELED":
    case "FAILED":
    case "FAILURE":
    case "DENIED":
    case "LOST":
    case "OVERDUE":
    case "HIGH":
    case "URGENT":
    case "CRITICAL":
    case "SPAM":
      return "danger";
    case "READY":
    case "OPEN":
    case "NEW":
    case "QUALIFIED":
    case "PROPOSAL":
    case "NEGOTIATION":
    case "MONTHLY":
    case "ANNUAL":
    case "YEARLY":
    case "TRIAL":
    case "MEDIUM":
    case "INFO":
      return "info";
    default:
      return "neutral";
  }
}

export function resolveStatusLabel(
  status: string | null | undefined,
  locale: "ar" | "en" | string = "ar",
): string {
  const raw = (status ?? "").trim();
  if (!raw) return "—";
  const mapped = STATUS_LABELS[raw.toUpperCase()];
  if (mapped) {
    return locale === "ar" ? mapped.ar : mapped.en;
  }
  return raw;
}

export function StatusBadge({
  status,
  variant,
  label,
  dot = false,
  className = "",
}: StatusBadgeProps) {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const resolved = variant ?? resolveStatusVariant(status);

  let content: React.ReactNode;
  if (label !== undefined && label !== null) {
    if (typeof label === "string") {
      const trimmed = label.trim();
      const upper = trimmed.toUpperCase();
      const statusUpper = (status ?? "").trim().toUpperCase();
      const isRawBackendCode =
        (statusUpper !== "" && upper === statusUpper) ||
        RAW_CODE_PATTERN.test(trimmed);
      const mapped = isRawBackendCode ? STATUS_LABELS[upper] : undefined;
      content = mapped ? (isAr ? mapped.ar : mapped.en) : label;
    } else {
      content = label;
    }
  } else {
    content = resolveStatusLabel(status, locale);
  }

  return (
    <span
      className={`${VARIANT_CLASSES[resolved]} whitespace-nowrap inline-flex items-center gap-1.5 ${className}`.trim()}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[resolved]}`}
        />
      )}
      <span>{content}</span>
    </span>
  );
}
