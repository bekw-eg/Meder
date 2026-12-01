import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendLocation, sendMessage } from "@/lib/telegram/api";
import type { ScanAccessLevel } from "@/lib/card-view";
import { callMessage, locationMessage, scanMessage, seizureMessage, type CallTarget } from "@/lib/telegram/messages";
import type { SeizureEvent } from "@/lib/seizure";

/**
 * Уведомления владельцу. Все функции глотают ошибки: сбой Telegram или БД
 * не должен мешать человеку рядом увидеть карточку.
 */

async function ownerChatId(ownerId: string): Promise<number | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("profiles").select("telegram_chat_id").eq("id", ownerId).maybeSingle();
  if (error) throw error;
  return data?.telegram_chat_id ?? null;
}

/**
 * Открытие карточки. Обычные открытия — не чаще раза в 60 секунд на карточку.
 * Экстренный доступ и вход по ПИН уходят всегда (повторы отсекает журнал).
 */
export async function notifyScan(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  level: ScanAccessLevel;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const chatId = await ownerChatId(params.ownerId);
    if (!chatId) return;

    if (params.level === "public") {
      const admin = createAdminClient();
      const { data: claimed, error } = await admin.rpc("claim_scan_notification", {
        p_card_id: params.cardId,
        p_seconds: 60,
      });
      if (error) throw error;
      if (!claimed) return; // антидребезг
    }

    // Обычное открытие — тихо; медик и экстренный доступ — со звуком.
    await sendMessage(chatId, scanMessage(params.personName, new Date(), params.level), {
      silent: params.level === "public",
    });
  } catch (err) {
    console.error("[notify] scan notification failed", err instanceof Error ? err.message : err);
  }
}

/** Сканирующий нажал «Позвонить» или 103/112 — срочно, со звуком. */
export async function notifyCall(params: {
  ownerId: string;
  personName: string;
  target: CallTarget;
  contactName: string | null;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const chatId = await ownerChatId(params.ownerId);
    if (!chatId) return;
    await sendMessage(chatId, callMessage(params.personName, new Date(), params.target, params.contactName));
  } catch (err) {
    console.error("[notify] call notification failed", err instanceof Error ? err.message : err);
  }
}

/** Таймер приступа на карточке: начало, превышение порога, конец. Всё со звуком. */
export async function notifySeizure(params: {
  ownerId: string;
  personName: string;
  event: SeizureEvent;
  minutes: number;
  durationS?: number | null;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const chatId = await ownerChatId(params.ownerId);
    if (!chatId) return;
    const text = seizureMessage(params.personName, new Date(), params.event, {
      minutes: params.minutes,
      durationS: params.durationS,
    });
    await sendMessage(chatId, text);
  } catch (err) {
    console.error("[notify] seizure notification failed", err instanceof Error ? err.message : err);
  }
}

export type LocationDelivery = "delivered" | "not_linked" | "failed";

/** Геопозиция, которую сканирующий сам отправил кнопкой. */
export async function notifyLocation(params: {
  ownerId: string;
  personName: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
}): Promise<LocationDelivery> {
  try {
    if (!isTelegramConfigured()) return "failed";
    const chatId = await ownerChatId(params.ownerId);
    if (!chatId) return "not_linked";
    const ok = await sendMessage(
      chatId,
      locationMessage(params.personName, new Date(), params.lat, params.lng, params.accuracyM),
    );
    if (ok) await sendLocation(chatId, params.lat, params.lng, params.accuracyM);
    return ok ? "delivered" : "failed";
  } catch (err) {
    console.error("[notify] location notification failed", err instanceof Error ? err.message : err);
    return "failed";
  }
}
