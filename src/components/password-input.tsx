"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState, type ComponentProps } from "react";
import { inputStyles } from "./ui";

type PasswordInputProps = Omit<ComponentProps<"input">, "type"> & {
  showLabel?: string;
  hideLabel?: string;
};

export function PasswordInput({
  className = "",
  showLabel,
  hideLabel,
  ...props
}: PasswordInputProps) {
  const t = useOwnerTranslator();
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        className={`${inputStyles} pr-12 ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? (hideLabel ?? t("Скрыть пароль")) : (showLabel ?? t("Показать пароль"))}
        aria-pressed={visible}
        className="press-feedback absolute right-1 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-muted hover:bg-paper-2 hover:text-ink active:bg-brand-soft aria-pressed:text-accent-deep"
      >
        {visible ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-6.94" />
            <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
