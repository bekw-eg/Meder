import "server-only";

/**
 * Минимальный клиент Telegram Bot API. Никогда не бросает исключения:
 * ошибка Telegram не должна ломать открытие карточки — логируем и идём дальше.
 */

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

export function botUsername(): string | null {
  const name = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "").trim();
  return name || null;
}

async function call(method: string, payload: Record<string, unknown>): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn(`[telegram] ${method} skipped: TELEGRAM_BOT_TOKEN is not set`);
    return false;
  }
  // Подмену Bot API разрешаем только вне Vercel.
  const mockBase = process.env.VERCEL ? undefined : process.env.TELEGRAM_API_BASE;
  const base = (mockBase || "https://api.telegram.org").replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error(`[telegram] ${method} failed: ${res.status}`);
      return false;
    }
    return true;
  } catch {
    console.error(`[telegram] ${method} transport error`);
    return false;
  }
}

/**
 * silent — сообщение приходит без звука (обычное открытие карточки).
 * Срочные события (звонок, медданные, геопозиция) шлются со звуком.
 */
export function sendMessage(chatId: number, text: string, options: { silent?: boolean } = {}): Promise<boolean> {
  return call("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(options.silent ? { disable_notification: true } : {}),
  });
}

export function sendLocation(chatId: number, lat: number, lng: number, accuracyM: number | null): Promise<boolean> {
  return call("sendLocation", {
    chat_id: chatId,
    latitude: lat,
    longitude: lng,
    ...(accuracyM ? { horizontal_accuracy: Math.min(1500, Math.max(0, accuracyM)) } : {}),
  });
}
