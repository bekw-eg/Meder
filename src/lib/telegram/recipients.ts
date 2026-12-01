/** Дополнительные получатели уведомлений (кроме самого владельца). */

export const MAX_RECIPIENTS = 5;
/** Приглашение пересылают через мессенджер — живёт дольше кода владельца. */
export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

/** Имя получателя: обрезка пробелов, 1–40 символов, иначе null. */
export function normalizeLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw.trim().replace(/\s+/g, " ");
  return label.length >= 1 && label.length <= 40 ? label : null;
}

export function uniqueChats(chats: (number | null | undefined)[]): number[] {
  return [...new Set(chats.filter((c): c is number => typeof c === "number"))];
}
