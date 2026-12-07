import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendLocation, sendMessage } from "@/lib/telegram/api";
import type { ScanAccessLevel } from "@/lib/card-view";
import { uniqueChats } from "@/lib/telegram/recipients";
import { hitLimit } from "@/lib/rate-limit";
import {
  callMessage,
  floodMessage,
  locationMessage,
  scanMessage,
  seizureMessage,
  type CallTarget,
} from "@/lib/telegram/messages";
import type { SeizureEvent } from "@/lib/seizure";

/**
 * Уведомления владельцу и приглашённым получателям. Все функции глотают ошибки: сбой Telegram или БД
 * не должен мешать человеку рядом увидеть карточку.
 */

/** Чат владельца и чаты приглашённых получателей, без повторов. */
export async function recipientChats(ownerId: string): Promise<number[]> {
  const admin = createAdminClient();
  const [profile, recipients] = await Promise.all([
    admin.from("profiles").select("telegram_chat_id").eq("id", ownerId).maybeSingle(),
    admin.from("telegram_recipients").select("chat_id").eq("owner_id", ownerId),
  ]);
  if (profile.error) throw profile.error;
  if (recipients.error) throw recipients.error;
  return uniqueChats([profile.data?.telegram_chat_id ?? null, ...(recipients.data ?? []).map((r) => r.chat_id)]);
}

/**
 * Подключено ли хоть одно уведомление (чат владельца или получатель).
 * Экстренный доступ без кода защищён только уведомлением, поэтому без чатов он
 * не работает. Смотрим на привязку в базе, а не на токен бота: так проверка
 * одинакова в продакшене и в тестах.
 */
export async function hasNotificationChats(ownerId: string): Promise<boolean> {
  return (await recipientChats(ownerId)).length > 0;
}

/** Отправка всем чатам параллельно; true, если дошло хотя бы до одного. */
export async function sendToAll(chats: number[], send: (chatId: number) => Promise<boolean>): Promise<boolean> {
  const results = await Promise.allSettled(chats.map(send));
  return results.some((r) => r.status === "fulfilled" && r.value);
}

/**
 * Потолок срочных уведомлений по карточке (src/lib/rate-limit.ts). Ссылку с
 * наклейки знает любой, кто её видел, поэтому без потолка можно засыпать
 * родителя тревогами, и настоящая потерялась бы среди них. На первой тревоге
 * сверх потолка родитель получает одно предупреждение, дальше — тишина, пока
 * окно не освободится.
 */
async function urgentAllowed(cardId: string, personName: string, chats: number[]): Promise<boolean> {
  const result = await hitLimit("urgentCard", cardId);
  if (result === "allowed") return true;
  if (result === "first_over") {
    const text = floodMessage(personName, new Date());
    await sendToAll(chats, (chatId) => sendMessage(chatId, text));
  }
  console.warn("[notify] urgent limit reached for card", cardId);
  return false;
}

/**
 * Открытие карточки. Обычные открытия — не чаще раза в 60 секунд на карточку.
 * Экстренный доступ, вход по ПИН и режим «Пропал» — срочные, под общим потолком.
 */
export async function notifyScan(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  level: ScanAccessLevel;
  /** Режим «Пропал»: обычное открытие тоже срочное. */
  missing?: boolean;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const chats = await recipientChats(params.ownerId);
    if (chats.length === 0) return;

    const isMissing = Boolean(params.missing);
    const silent = params.level === "public" && !isMissing;

    if (silent) {
      const admin = createAdminClient();
      const { data: claimed, error } = await admin.rpc("claim_scan_notification", {
        p_card_id: params.cardId,
        p_seconds: 60,
      });
      if (error) throw error;
      if (!claimed) return; // антидребезг
    } else if (!(await urgentAllowed(params.cardId, params.personName, chats))) {
      return;
    }

    // Обычное открытие — тихо; режим «Пропал», медик и экстренный доступ — со звуком.
    const text = scanMessage(params.personName, new Date(), params.level, isMissing);
    await sendToAll(chats, (chatId) => sendMessage(chatId, text, { silent }));
  } catch (err) {
    console.error("[notify] scan notification failed", err instanceof Error ? err.message : err);
  }
}

/** Сканирующий нажал «Позвонить» или 103/112 — срочно, со звуком. */
export async function notifyCall(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  target: CallTarget;
  contactName: string | null;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const chats = await recipientChats(params.ownerId);
    if (chats.length === 0 || !(await urgentAllowed(params.cardId, params.personName, chats))) return;
    const text = callMessage(params.personName, new Date(), params.target, params.contactName);
    await sendToAll(chats, (chatId) => sendMessage(chatId, text));
  } catch (err) {
    console.error("[notify] call notification failed", err instanceof Error ? err.message : err);
  }
}

/** Таймер приступа на карточке: начало, превышение порога, конец. Всё со звуком. */
export async function notifySeizure(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  event: SeizureEvent;
  minutes: number;
  durationS?: number | null;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const chats = await recipientChats(params.ownerId);
    if (chats.length === 0 || !(await urgentAllowed(params.cardId, params.personName, chats))) return;
    const text = seizureMessage(params.personName, new Date(), params.event, {
      minutes: params.minutes,
      durationS: params.durationS,
    });
    await sendToAll(chats, (chatId) => sendMessage(chatId, text));
  } catch (err) {
    console.error("[notify] seizure notification failed", err instanceof Error ? err.message : err);
  }
}

export type LocationDelivery = "delivered" | "not_linked" | "failed";

/** Геопозиция, которую сканирующий сам отправил кнопкой. */
export async function notifyLocation(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
}): Promise<LocationDelivery> {
  try {
    if (!isTelegramConfigured()) return "failed";
    const chats = await recipientChats(params.ownerId);
    if (chats.length === 0) return "not_linked";
    if (!(await urgentAllowed(params.cardId, params.personName, chats))) return "failed";
    const text = locationMessage(params.personName, new Date(), params.lat, params.lng, params.accuracyM);
    const ok = await sendToAll(chats, async (chatId) => {
      const sent = await sendMessage(chatId, text);
      if (sent) await sendLocation(chatId, params.lat, params.lng, params.accuracyM);
      return sent;
    });
    return ok ? "delivered" : "failed";
  } catch (err) {
    console.error("[notify] location notification failed", err instanceof Error ? err.message : err);
    return "failed";
  }
}
