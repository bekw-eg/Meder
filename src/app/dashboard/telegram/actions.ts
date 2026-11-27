"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { generateLinkCode } from "@/lib/codes";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendMessage } from "@/lib/telegram/api";
import { BOT_TEXT } from "@/lib/telegram/messages";

export type LinkCodeState = { code?: string; expiresAt?: string; error?: string };
export type TestState = { result?: "sent" | "failed" | "not_linked" };

const CODE_TTL_MS = 15 * 60 * 1000;

/** Одноразовый код привязки. Создаёт сервер: владелец не может выбрать свой код. */
export async function createLinkCode(): Promise<LinkCodeState> {
  const { user } = await requireUser();
  const admin = createAdminClient();

  // Старые неиспользованные коды больше не нужны.
  await admin.from("telegram_link_codes").delete().eq("owner_id", user.id).is("used_at", null);

  const code = generateLinkCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();
  const { error } = await admin.from("telegram_link_codes").insert({ code, owner_id: user.id, expires_at: expiresAt });
  if (error) {
    console.error("[telegram] create link code failed", error.message);
    return { error: "Не удалось создать код. Попробуйте ещё раз." };
  }
  return { code, expiresAt };
}

export async function unlinkTelegram(): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("unlink_telegram");
  if (error) {
    console.error("[telegram] unlink failed", error.message);
    throw new Error("Не удалось отключить Telegram");
  }
  revalidatePath("/dashboard/telegram");
}

export async function sendTestMessage(): Promise<TestState> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("profiles").select("telegram_chat_id").eq("id", user.id).maybeSingle();
  if (!data?.telegram_chat_id) return { result: "not_linked" };
  if (!isTelegramConfigured()) return { result: "failed" };
  const ok = await sendMessage(data.telegram_chat_id, BOT_TEXT.test);
  return { result: ok ? "sent" : "failed" };
}
