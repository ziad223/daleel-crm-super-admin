"use client";

import React from "react";

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  actions?: React.ReactNode;
  /** Render inside standard elevated white header card (default true). */
  card?: boolean;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  icon,
  badge,
  breadcrumb,
  actions,
  card = true,
  className = "",
}: PageHeaderProps) {
  const containerClass = card
    ? "rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs"
    : "";

  return (
    <header className={`${containerClass} space-y-2 text-start ${className}`.trim()}>
      {breadcrumb && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          {breadcrumb}
        </div>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5 text-start min-w-0">
          {icon && (
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-border)]">
              {icon}
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold leading-tight text-slate-900">
                {title}
              </h1>
              {badge && <div className="inline-flex items-center">{badge}</div>}
            </div>
            {subtitle && (
              <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
