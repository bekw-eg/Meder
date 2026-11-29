import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Общие элементы интерфейса в стиле Sticker: чёткая обводка, жёсткая тень и тактильный отклик. */

export const buttonStyles = {
  primary: "sticker-btn sticker-btn-primary",
  secondary: "sticker-btn sticker-btn-secondary",
  lime: "sticker-btn sticker-btn-lime",
  ghost: "sticker-btn sticker-btn-ghost",
  ink: "sticker-btn sticker-btn-ink",
  danger: "sticker-btn sticker-btn-danger",
  dangerOutline: "sticker-btn sticker-btn-danger-outline",
} as const;

type Variant = keyof typeof buttonStyles;

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

export const inputStyles =
  "block min-h-12 w-full rounded-[14px] border-[2.5px] border-ink bg-paper-3 px-3.5 py-2.5 text-base font-medium text-ink shadow-[3px_3px_0_var(--color-ink)] placeholder:text-muted/70 focus:bg-white aria-[invalid=true]:border-danger aria-[invalid=true]:shadow-[3px_3px_0_var(--color-danger)] transition-colors";

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-ink">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="mt-0.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-bold text-danger-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Alert({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles = {
    error: "border-danger bg-danger-soft text-danger-strong shadow-[4px_5px_0_var(--color-danger)]",
    success: "border-ink bg-accent-2 text-ink shadow-[4px_5px_0_var(--color-ink)]",
    info: "border-ink bg-paper-3 text-ink shadow-[4px_5px_0_var(--color-ink)]",
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-[18px] border-[2.5px] p-4 font-bold ${styles}`}
    >
      {children}
    </div>
  );
}
