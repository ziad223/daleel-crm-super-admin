"use client";

import React from "react";

export type StatCardTone =
  | "primary"
  | "emerald"
  | "amber"
  | "blue"
  | "violet"
  | "rose"
  | "slate";

export interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  tone?: StatCardTone;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatCardTone, string> = {
  primary: "bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-border)]",
  emerald: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
  amber: "bg-amber-50 text-amber-700 border border-amber-200/70",
  blue: "bg-sky-50 text-sky-700 border border-sky-200/70",
  violet: "bg-violet-50 text-violet-700 border border-violet-200/70",
  rose: "bg-rose-50 text-rose-700 border border-rose-200/70",
  slate: "bg-slate-100 text-slate-700 border border-slate-200/80",
};

export function StatCard({
  label,
  value,
  icon,
  tone = "primary",
  subtitle,
  badge,
  className = "",
}: StatCardProps) {
  const isLongValue = typeof value === "string" && value.trim().length > 16;

  return (
    <div
      className={`stat-card h-full flex flex-col justify-between gap-3 text-start ${className}`.trim()}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-slate-500 leading-snug">
              {label}
            </p>
            {badge}
          </div>
          <div
            className={`${
              isLongValue ? "text-lg sm:text-xl leading-snug" : "text-2xl leading-tight"
            } font-extrabold text-slate-900 tabular-nums break-words`}
          >
            {value}
          </div>
        </div>
        {icon && (
          <div
            className={`flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl ${TONE_CLASSES[tone]}`}
          >
            {icon}
          </div>
        )}
      </div>

      {subtitle && (
        <div
          className={`stat-card-subtitle text-xs text-slate-500 leading-relaxed break-words ${
            typeof subtitle === "string" ? "line-clamp-2" : ""
          }`.trim()}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
}
