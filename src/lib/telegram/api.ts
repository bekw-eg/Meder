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

/**
 * sent — доставлено; blocked — чат недоступен навсегда; failed — можно повторить;
 * retryAfter — Telegram просит подождать столько секунд (429).
 */
export type SendResult = "sent" | "blocked" | "failed" | { retryAfter: number };

function retryAfter(value: unknown): SendResult {
  const seconds = Math.ceil(Number(value));
  // Без срока повторяем по обычному расписанию. Сутки — срок самой долгой очереди.
  return seconds > 0 ? { retryAfter: Math.min(seconds, 86_400) } : "failed";
}

/**
 * Ответы Telegram, после которых повтор бессмыслен: бот заблокирован, чат
 * удалён, пользователь деактивирован или бота исключили из группы.
 */
export function isPermanentChatError(status: number, description: string): boolean {
  if (status === 403) return true;
  return status === 400 && /chat not found|user is deactivated|bot was kicked/i.test(description);
}

async function call(method: string, payload: Record<string, unknown>): Promise<SendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn(`[telegram] ${method} skipped: TELEGRAM_BOT_TOKEN is not set`);
    return "failed";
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
      const body = (await res.json().catch(() => null)) as
        { description?: unknown; parameters?: { retry_after?: unknown } } | null;
      const description = typeof body?.description === "string" ? body.description : "";
      console.error(`[telegram] ${method} failed: ${res.status}`);
      if (res.status === 429) return retryAfter(body?.parameters?.retry_after);
      return isPermanentChatError(res.status, description) ? "blocked" : "failed";
    }
    return "sent";
  } catch {
    console.error(`[telegram] ${method} transport error`);
    return "failed";
  }
}

/**
 * silent — сообщение приходит без звука (обычное открытие карточки).
 * Срочные события (звонок, медданные, геопозиция) шлются со звуком.
 */
export type SendOptions = {
  silent?: boolean;
  /** Публичный https-адрес картинки: маленькое превью над текстом. */
  image?: string;
};

export async function sendMessage(chatId: number, text: string, options: SendOptions = {}): Promise<boolean> {
  return (await sendMessageResult(chatId, text, options)) === "sent";
}

/** Как sendMessage, но отличает заблокированный чат от временной ошибки. */
export function sendMessageResult(chatId: number, text: string, options: SendOptions = {}): Promise<SendResult> {
  const image = options.image;
  return call("sendMessage", {
    chat_id: chatId,
    // Невидимая ссылка на картинку: по ней Telegram строит превью.
    text: image ? `<a href="${image.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">&#8205;</a>${text}` : text,
    parse_mode: "HTML",
    link_preview_options: image
      ? { url: image, prefer_small_media: true, show_above_text: true }
      : { is_disabled: true },
    ...(options.silent ? { disable_notification: true } : {}),
  });
}

export async function sendLocation(chatId: number, lat: number, lng: number, accuracyM: number | null): Promise<boolean> {
  return (await call("sendLocation", {
    chat_id: chatId,
    latitude: lat,
    longitude: lng,
    ...(accuracyM ? { horizontal_accuracy: Math.min(1500, Math.max(0, accuracyM)) } : {}),
  })) === "sent";
}
