import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendMessage } from "@/lib/telegram/api";
import { BOT_TEXT } from "@/lib/telegram/messages";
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
 * На всё остальное отвечаем 200, чтобы Telegram не повторял апдейт.
 */
export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const message = parseUpdate(await request.json().catch(() => null));
  if (!message) return NextResponse.json({ ok: true });

  try {
    await handleMessage(message.chatId, message.chatType, message.command);
  } catch (err) {
    console.error("[telegram] webhook handling failed", err instanceof Error ? err.message : err);
  }
  return NextResponse.json({ ok: true });
}

async function handleMessage(chatId: number, chatType: string, command: BotCommand) {
  const admin = createAdminClient();

  if (command.kind === "start") {
    if (!command.code) {
      await sendMessage(chatId, BOT_TEXT.help);
      return;
    }
    if (chatType !== "private") {
      await sendMessage(chatId, BOT_TEXT.privateOnly);
      return;
    }

    // Одноразовый код: помечаем использованным атомарно, только если он свежий.
    const { data: codeRow } = await admin
      .from("telegram_link_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("code", command.code)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("owner_id")
      .maybeSingle();

    if (!codeRow) {
      await sendMessage(chatId, BOT_TEXT.badCode);
      return;
    }

    // Один чат — один кабинет: снимаем привязку этого чата с других профилей.
    await admin.from("profiles").update({ telegram_chat_id: null }).eq("telegram_chat_id", chatId);
    const { error } = await admin
      .from("profiles")
      .update({ telegram_chat_id: chatId })
      .eq("id", codeRow.owner_id);
    if (error) throw error;

    await sendMessage(chatId, BOT_TEXT.linked);
    return;
  }

  if (command.kind === "stop") {
    const { data } = await admin
      .from("profiles")
      .update({ telegram_chat_id: null })
      .eq("telegram_chat_id", chatId)
      .select("id");
    await sendMessage(chatId, data && data.length > 0 ? BOT_TEXT.stopped : BOT_TEXT.notLinked);
    return;
  }

  await sendMessage(chatId, BOT_TEXT.help);
}
