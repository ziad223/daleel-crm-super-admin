"use client";

import React from "react";

export interface FormFieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  helperText?: React.ReactNode;
  error?: React.ReactNode;
  labelExtra?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  required = false,
  helperText,
  error,
  labelExtra,
  children,
  className = "",
}: FormFieldProps) {
  return (
    <div className={`space-y-1.5 text-start ${className}`.trim()}>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="block text-xs font-semibold text-slate-700"
        >
          <span>{label}</span>
          {required && (
            <span aria-hidden="true" className="ms-1 text-rose-600">
              *
            </span>
          )}
        </label>
        {labelExtra && <div className="text-xs text-slate-500">{labelExtra}</div>}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-slate-500">{helperText}</p>
      ) : null}
    </div>
  );
}
