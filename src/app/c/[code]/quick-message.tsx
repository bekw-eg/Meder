"use client";

import { useState } from "react";

/**
 * Запасной канал связи, когда позвонить не получается (нет денег на счёте,
 * человек не может говорить, не берут трубку): SMS и WhatsApp с готовым текстом.
 * На демо-странице вместо открытия приложения показывает подсказку.
 */
export function QuickMessage({
  hint,
  sms,
  whatsapp,
  demoMessage,
}: {
  hint: string;
  sms: { href: string; label: string; ariaLabel: string };
  whatsapp: { href: string; label: string; ariaLabel: string } | null;
  demoMessage?: string;
}) {
  const [demoShown, setDemoShown] = useState(false);
  const links = whatsapp ? [sms, whatsapp] : [sms];
  const className =
    "sticker-btn sticker-btn-secondary min-h-12 flex-[1_1_7rem] px-4 py-2 text-base font-bold";

  return (
    <div className="mt-3">
      <p className="text-sm font-semibold text-muted">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {links.map((link) =>
          demoMessage ? (
            <button key={link.label} type="button" onClick={() => setDemoShown(true)} className={className}>
              {link.label}
            </button>
          ) : (
            <a
              key={link.label}
              href={link.href}
              aria-label={link.ariaLabel}
              // WhatsApp открывается в новой вкладке, чтобы карточка осталась под рукой.
              {...(link.href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={className}
            >
              {link.label}
            </a>
          ),
        )}
      </div>
      {demoMessage && demoShown ? (
        <p
          role="status"
          className="mt-2.5 rounded-2xl border-[1.5px] border-accent/30 bg-brand-soft p-4 font-semibold text-ink"
        >
          {demoMessage}
        </p>
      ) : null}
    </div>
  );
}
