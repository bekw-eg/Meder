"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/lib/i18n";
import { Icon } from "./ui/icon";

function Options({ locale }: { locale: Locale }) {
  const { pending } = useFormStatus();
  return (
    <div className="language-options" aria-busy={pending}>
      {LOCALES.map((code) => (
        <button key={code} type="submit" name="lang" value={code} lang={code}
          aria-pressed={locale === code} disabled={pending}>
          {LOCALE_NAMES[code]}
          {locale === code && <Icon name="check" />}
        </button>
      ))}
    </div>
  );
}

export function LanguageSwitcherControl({ locale, label, action, className = "" }: {
  locale: Locale;
  label: string;
  action: (formData: FormData) => Promise<void>;
  className?: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  function close() {
    if (!menu.current) return;
    menu.current.open = false;
    menu.current.querySelector("summary")?.focus({ preventScroll: true });
  }

  return (
    <form action={action} aria-label={label} className={`language ${className}`} onSubmit={close}>
      <details ref={menu} onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }} onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}>
        <summary aria-label={`${locale.toUpperCase()} · ${label} · ${LOCALE_NAMES[locale]}`} data-testid="language-toggle">
          <Icon name="globe" className="size-[18px]" />
          {locale.toUpperCase()}
          <Icon name="down" className="size-4" />
        </summary>
        <Options locale={locale} />
      </details>
    </form>
  );
}
