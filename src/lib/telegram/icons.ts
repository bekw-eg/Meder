import { siteUrl } from "@/lib/env";
import type { BraceletTeamEvent } from "./messages";

/**
 * Картинки к сообщениям о браслете (public/telegram/*.png). Telegram не
 * вставляет картинку в строку текста, поэтому она приходит маленьким превью
 * над сообщением.
 */
export type TelegramIcon =
  | "bracelet-urgent"
  | "bracelet-lost"
  | "bracelet-found"
  | "bracelet-new-code"
  | "bracelet-tap"
  | "team-alert";

export const BRACELET_TEAM_ICON: Record<BraceletTeamEvent, TelegramIcon> = {
  lost: "bracelet-lost",
  found: "bracelet-found",
  reissued: "bracelet-new-code",
  scan: "bracelet-tap",
};

/** Владельцу: в первые 30 минут — срочная, после блокировки — обычная. */
export function lostBraceletScanIcon(pending: boolean): TelegramIcon {
  return pending ? "bracelet-urgent" : "bracelet-lost";
}

/**
 * Адрес картинки. Telegram скачивает её сам, поэтому нужен публичный https:
 * на localhost сообщение уходит без картинки.
 */
export function telegramIconUrl(icon: TelegramIcon, base?: string): string | null {
  let root: string;
  try {
    root = base ?? siteUrl();
  } catch {
    return null;
  }
  if (!root.startsWith("https://")) return null;
  return `${root.replace(/\/+$/, "")}/telegram/${icon}.png`;
}
