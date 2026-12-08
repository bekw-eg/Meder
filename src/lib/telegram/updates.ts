import { isLocale, type Locale } from "@/lib/i18n";

/**
 * Разбор входящих апдейтов Telegram. Нас интересуют только текстовые
 * сообщения: /start <код>, /stop и всё остальное (подсказка).
 */

export type BotCommand =
  | { kind: "start"; code: string | null }
  | { kind: "stop" }
  | { kind: "other" };

export interface IncomingMessage {
  chatId: number;
  chatType: string;
  command: BotCommand;
  locale?: Locale;
}

const LINK_CODE = /^[A-Za-z0-9_-]{16,64}$/;

export function parseCommand(text: string): BotCommand {
  const [head, ...rest] = text.trim().split(/\s+/);
  // /start и /start@MederBot
  const cmd = head?.toLowerCase().split("@")[0];
  if (cmd === "/start") {
    const arg = rest[0] ?? "";
    return { kind: "start", code: LINK_CODE.test(arg) ? arg : null };
  }
  if (cmd === "/stop") return { kind: "stop" };
  return { kind: "other" };
}

export function parseUpdate(update: unknown): IncomingMessage | null {
  if (!update || typeof update !== "object") return null;
  const message = (update as { message?: unknown }).message;
  if (!message || typeof message !== "object") return null;
  const { chat, text, from } = message as {
    chat?: { id?: unknown; type?: unknown };
    text?: unknown;
    from?: { language_code?: unknown };
  };
  if (!chat || typeof chat.id !== "number" || typeof text !== "string") return null;
  const locale = typeof from?.language_code === "string" ? from.language_code.toLowerCase().split("-")[0] : null;
  return {
    chatId: chat.id,
    chatType: typeof chat.type === "string" ? chat.type : "unknown",
    command: parseCommand(text),
    ...(isLocale(locale) ? { locale } : {}),
  };
}
