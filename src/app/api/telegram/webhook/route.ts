import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendMessage } from "@/lib/telegram/api";
import { BOT_TEXT, recipientLinkedMessage } from "@/lib/telegram/messages";
import { MAX_RECIPIENTS } from "@/lib/telegram/recipients";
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
      .select("owner_id, recipient_label")
      .maybeSingle();

    if (!codeRow) {
      await sendMessage(chatId, BOT_TEXT.badCode);
      return;
    }

    if (codeRow.recipient_label) {
      await addRecipient(chatId, codeRow.owner_id, codeRow.recipient_label);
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
    // Отписка и от своего кабинета, и от всех чужих, куда чат был приглашён.
    const [owner, recipient] = await Promise.all([
      admin.from("profiles").update({ telegram_chat_id: null }).eq("telegram_chat_id", chatId).select("id"),
      admin.from("telegram_recipients").delete().eq("chat_id", chatId).select("id"),
    ]);
    const stopped = (owner.data?.length ?? 0) + (recipient.data?.length ?? 0) > 0;
    await sendMessage(chatId, stopped ? BOT_TEXT.stopped : BOT_TEXT.notLinked);
    return;
  }

  await sendMessage(chatId, BOT_TEXT.help);
}

/** Приглашённый получатель: повторное приглашение того же чата обновляет имя. */
async function addRecipient(chatId: number, ownerId: string, label: string) {
  const admin = createAdminClient();
  const { data: existing, error: listError } = await admin
    .from("telegram_recipients")
    .select("chat_id")
    .eq("owner_id", ownerId);
  if (listError) throw listError;

  const already = (existing ?? []).some((r) => r.chat_id === chatId);
  if (!already && (existing ?? []).length >= MAX_RECIPIENTS) {
    await sendMessage(chatId, BOT_TEXT.tooManyRecipients);
    return;
  }

  const { error } = await admin
    .from("telegram_recipients")
    .upsert({ owner_id: ownerId, chat_id: chatId, label }, { onConflict: "owner_id,chat_id" });
  if (error) throw error;

  await sendMessage(chatId, recipientLinkedMessage(label));
}
