"use client";

import { useFormStatus } from "react-dom";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/lib/i18n";

function SegmentedButtons({
  locale,
  surface,
}: {
  locale: Locale;
  surface: "light" | "dark";
}) {
  const { pending, data } = useFormStatus();
  const targetLang = pending ? data?.get("lang") : null;

  const groupClass =
    surface === "dark"
      ? "inline-flex items-center rounded-full border border-paper/20 bg-paper/10 p-0.5"
      : "inline-flex items-center rounded-full border-[1.5px] border-rule bg-paper-2 p-0.5";

  return (
    <div className={groupClass} aria-busy={pending || undefined}>
      {LOCALES.map((code) => {
        const active = code === locale;
        const isVisuallyActive = active && !pending;
        const isSwitchingTo = pending && targetLang === code;

        const stateClass =
          surface === "dark"
            ? isVisuallyActive
              ? "bg-surface text-ink shadow-xs"
              : isSwitchingTo
                ? "bg-paper/25 text-paper animate-pulse"
                : "text-paper/85 hover:bg-paper/15 hover:text-paper"
            : isVisuallyActive
              ? "bg-accent text-accent-ink shadow-xs"
              : isSwitchingTo
                ? "bg-brand-soft text-ink animate-pulse"
                : "text-ink-2 hover:bg-surface/80 hover:text-ink";

        return (
          <button
            key={code}
            type="submit"
            name="lang"
            value={code}
            lang={code}
            aria-label={LOCALE_NAMES[code]}
            aria-pressed={active}
            disabled={pending}
            className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full px-2 text-xs font-bold uppercase tracking-wide transition-colors disabled:cursor-wait sm:px-3 ${stateClass}`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}

export function LanguageSwitcherControl({
  locale,
  label,
  action,
  className = "",
  surface = "light",
}: {
  locale: Locale;
  label: string;
  action: (formData: FormData) => Promise<void>;
  className?: string;
  surface?: "light" | "dark";
}) {
  return (
    <form action={action} aria-label={label} className={`inline-flex shrink-0 ${className}`}>
      <SegmentedButtons locale={locale} surface={surface} />
    </form>
  );
}
