import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Общие элементы интерфейса Meder: высокий контраст, спокойная тактильная форма и чёткий фокус. */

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
  "block min-h-12 w-full rounded-xl border-[1.5px] border-line bg-surface px-3.5 py-2.5 text-base font-medium text-ink shadow-xs placeholder:text-muted/70 focus:border-accent focus:bg-surface aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-soft/50 transition-colors";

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
  id,
  tone = "error",
  children,
}: {
  id?: string;
  tone?: "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles = {
    error: "border-danger/40 bg-danger-soft text-danger-strong",
    success: "border-success/35 bg-success-soft text-ink",
    info: "border-accent/30 bg-brand-soft text-ink",
  }[tone];
  return (
    <div
      id={id}
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-2xl border-[1.5px] p-4 font-medium shadow-xs ${styles}`}
    >
      {children}
    </div>
  );
}
