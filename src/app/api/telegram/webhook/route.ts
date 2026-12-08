import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendMessage } from "@/lib/telegram/api";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n";
import { getBotText, recipientLinkedMessage } from "@/lib/telegram/messages";
import { parseUpdate, type BotCommand } from "@/lib/telegram/updates";

export const dynamic = "force-dynamic";

function secretMatches(received: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Вебхук бота. Telegram передаёт secret_token (задаётся в setWebhook)
 * в заголовке X-Telegram-Bot-Api-Secret-Token — без него запрос отклоняем.
 * При временной ошибке БД возвращаем 503, чтобы Telegram повторил апдейт.
 */
export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const message = parseUpdate(await request.json().catch(() => null));
  if (!message) return NextResponse.json({ ok: true });

  try {
    await handleMessage(message.chatId, message.chatType, message.command, message.locale ?? DEFAULT_LOCALE);
  } catch {
    console.error("[telegram] webhook database operation failed");
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}

async function handleMessage(chatId: number, chatType: string, command: BotCommand, locale: Locale) {
  const admin = createAdminClient();
  const BOT_TEXT = getBotText(locale);

  if (command.kind === "start") {
    if (!command.code) {
      await sendMessage(chatId, BOT_TEXT.help);
      return;
    }
    if (chatType !== "private") {
      await sendMessage(chatId, BOT_TEXT.privateOnly);
      return;
    }

    const { data, error } = await admin.rpc("redeem_telegram_link", {
      p_code: command.code,
      p_chat_id: chatId,
    }).single();
    if (error) throw error;

    const replies = {
      invalid: BOT_TEXT.badCode,
      full: BOT_TEXT.tooManyRecipients,
      conflict: BOT_TEXT.linkConflict,
      linked: data.label ? recipientLinkedMessage(data.label, locale) : BOT_TEXT.linked,
    };
    const text = replies[data.outcome as keyof typeof replies] ?? BOT_TEXT.badCode;
    await sendMessage(chatId, text);
    return;
  }

  if (command.kind === "stop") {
    const { data, error } = await admin.rpc("stop_telegram_chat", { p_chat_id: chatId });
    if (error) throw error;
    await sendMessage(chatId, data ? BOT_TEXT.stopped : BOT_TEXT.notLinked);
    return;
  }

  await sendMessage(chatId, BOT_TEXT.help);
}
