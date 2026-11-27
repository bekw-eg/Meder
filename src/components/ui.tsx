import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Общие элементы интерфейса: крупные, контрастные, с видимым фокусом. */

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const buttonStyles = {
  primary: `${base} bg-brand text-white hover:bg-brand-strong`,
  secondary: `${base} border-2 border-brand text-brand-strong hover:bg-brand-soft`,
  ghost: `${base} text-ink hover:bg-surface`,
  danger: `${base} bg-danger text-white hover:bg-danger-strong`,
  dangerOutline: `${base} border-2 border-danger text-danger-strong hover:bg-danger-soft`,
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
  "block min-h-12 w-full rounded-xl border-2 border-line bg-white px-3 py-2 text-base text-ink placeholder:text-muted/70 focus:border-brand aria-[invalid=true]:border-danger";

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
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-danger-strong">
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
    error: "border-danger bg-danger-soft text-danger-strong",
    success: "border-brand bg-brand-soft text-brand-strong",
    info: "border-line bg-surface text-ink",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border-2 p-3 font-semibold ${styles}`}>
      {children}
    </div>
  );
}
