"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { generateLinkCode } from "@/lib/codes";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendMessage } from "@/lib/telegram/api";
import { getBotText } from "@/lib/telegram/messages";
import { INVITE_TTL_MS, MAX_RECIPIENTS, normalizeLabel } from "@/lib/telegram/recipients";
import { recipientChats, sendToAll } from "@/lib/notify";
import { isUuid } from "@/lib/owner-cards";

export type LinkCodeState = { code?: string; expiresAt?: string; error?: string };
export type TestState = { result?: "sent" | "failed" | "not_linked" };
export type TelegramPreferencesState = { result?: "saved" | "failed" };

const CODE_TTL_MS = 15 * 60 * 1000;

/** Одноразовый код привязки. Создаёт сервер: владелец не может выбрать свой код. */
export async function createLinkCode(): Promise<LinkCodeState> {
  const { user } = await requireUser();
  const admin = createAdminClient();

  // Старые неиспользованные коды больше не нужны.
  await admin
    .from("telegram_link_codes")
    .delete()
    .eq("owner_id", user.id)
    .is("used_at", null)
    .is("recipient_label", null);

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
  if (!isTelegramConfigured()) return { result: "failed" };
  const chats = await recipientChats(user.id);
  if (chats.length === 0) return { result: "not_linked" };
  const { data } = await supabase.from("profiles").select("notification_locale").eq("id", user.id).maybeSingle();
  const locale = isLocale(data?.notification_locale) ? data.notification_locale : DEFAULT_LOCALE;
  const ok = await sendToAll(chats, (chatId) => sendMessage(chatId, getBotText(locale).test));
  return { result: ok ? "sent" : "failed" };
}

export async function saveTelegramPreferences(
  _previous: TelegramPreferencesState,
  formData: FormData,
): Promise<TelegramPreferencesState> {
  const locale = formData.get("notificationLocale");
  if (!isLocale(locale)) return { result: "failed" };
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("profiles").update({
    notification_locale: locale,
    public_scan_sound: formData.get("publicScanSound") === "on",
  }).eq("id", user.id);
  if (error) {
    console.error("[telegram] failed to save preferences", error.code);
    return { result: "failed" };
  }
  revalidatePath("/dashboard/telegram");
  return { result: "saved" };
}

export type InviteState = { code?: string; label?: string; expiresAt?: string; error?: string };

/** Одноразовая ссылка для второго родителя, бабушки, учителя… */
export async function createRecipientInvite(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const { supabase, user } = await requireUser();
  const label = normalizeLabel(formData.get("label"));
  if (!label) return { error: "Укажите, кто это: например, «Папа» или «Бабушка» (до 40 символов)." };

  const admin = createAdminClient();
  const now = new Date().toISOString();
  // Просроченные и использованные приглашения больше не нужны.
  await admin.from("telegram_link_codes").delete().eq("owner_id", user.id).not("recipient_label", "is", null).lt("expires_at", now);

  const [{ count: recipients }, { count: pending }] = await Promise.all([
    supabase.from("telegram_recipients").select("id", { count: "exact", head: true }),
    admin
      .from("telegram_link_codes")
      .select("code", { count: "exact", head: true })
      .eq("owner_id", user.id)
      .not("recipient_label", "is", null)
      .is("used_at", null),
  ]);
  if ((recipients ?? 0) >= MAX_RECIPIENTS) {
    const t = await getOwnerTranslator();
    return { error: t("Уже {0} получателей — удалите кого-то, чтобы пригласить нового.", MAX_RECIPIENTS) };
  }
  if ((pending ?? 0) >= MAX_RECIPIENTS) {
    return { error: "Слишком много неиспользованных приглашений. Они действуют сутки — попробуйте позже." };
  }

  const code = generateLinkCode();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
  const { error } = await admin
    .from("telegram_link_codes")
    .insert({ code, owner_id: user.id, expires_at: expiresAt, recipient_label: label });
  if (error) {
    console.error("[telegram] create invite failed", error.message);
    return { error: "Не удалось создать приглашение. Попробуйте ещё раз." };
  }
  return { code, label, expiresAt };
}

export async function promoteRecipient(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const { user } = await requireUser();
  const { error } = await createAdminClient().from("telegram_recipients")
    .update({ rescue_priority: new Date().toISOString() })
    .eq("owner_id", user.id).eq("id", id).select("id").single();
  if (!error) revalidatePath("/dashboard/telegram");
  return !error;
}

export async function removeRecipient(id: string): Promise<void> {
  if (!isUuid(id)) return;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("telegram_recipients").delete().eq("id", id);
  if (error) {
    console.error("[telegram] remove recipient failed", error.message);
    throw new Error("Не удалось удалить получателя");
  }
  revalidatePath("/dashboard/telegram");
}
