"use client";

import type { ReactNode } from "react";
import type { CallTarget } from "@/lib/telegram/messages";

/**
 * Ссылка tel:, которая перед звонком отмечает его на сервере (срочное
 * уведомление владельцу). sendBeacon не задерживает набор номера; без scanId
 * (предпросмотр владельца, бот) — обычная ссылка.
 */
export function TrackedCallLink({
  href,
  code,
  scanId,
  token,
  target,
  className,
  children,
}: {
  href: string;
  code: string;
  scanId: string | null;
  /** Подписанный токен открытия: заменяет cookie, если браузер её не хранит. */
  token?: string | null;
  target: CallTarget;
  className?: string;
  children: ReactNode;
}) {
  function track() {
    if (!scanId || typeof navigator.sendBeacon !== "function") return;
    try {
      const body = new Blob([JSON.stringify({ scanId, token, target })], { type: "application/json" });
      navigator.sendBeacon(`/c/${encodeURIComponent(code)}/call`, body);
    } catch {
      // Отметка — не критична: звонок важнее.
    }
  }

  return (
    <a href={href} onClick={track} className={className}>
      {children}
    </a>
  );
}
