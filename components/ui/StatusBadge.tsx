"use client";

import React from "react";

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
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  info: "bg-blue-500",
  neutral: "bg-slate-400",
};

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
      return "success";
    case "PENDING":
    case "PENDING_APPROVAL":
    case "PENDING_FIRST_PASSWORD_CHANGE":
    case "PARTIALLY_PAID":
    case "ISSUED":
    case "SENT":
    case "SUSPENDED":
    case "OPTIONAL":
    case "IN_PROGRESS":
    case "CONTACTED":
      return "warning";
    case "REJECTED":
    case "REVOKED":
    case "VOID":
    case "EXPIRED":
    case "CANCELLED":
    case "FAILED":
    case "DENIED":
    case "LOST":
    case "OVERDUE":
      return "danger";
    case "READY":
    case "OPEN":
    case "NEW":
    case "QUALIFIED":
    case "PROPOSAL":
    case "NEGOTIATION":
    case "MONTHLY":
    case "ANNUAL":
      return "info";
    default:
      return "neutral";
  }
}

export function StatusBadge({
  status,
  variant,
  label,
  dot = false,
  className = "",
}: StatusBadgeProps) {
  const resolved = variant ?? resolveStatusVariant(status);
  const content = label ?? status ?? "—";

  return (
    <span className={`${VARIANT_CLASSES[resolved]} gap-1.5 ${className}`.trim()}>
      {dot && (
        <span
          aria-hidden="true"
          className={`inline-block h-1.5 w-1.5 rounded-full ${DOT_CLASSES[resolved]}`}
        />
      )}
      <span>{content}</span>
    </span>
  );
}
