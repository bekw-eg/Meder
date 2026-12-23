import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured } from "@/lib/telegram/api";
import { buildTelegramBatch, scheduleTelegram } from "@/lib/telegram/outbox";
import { scheduleTeamMessage } from "@/lib/telegram/team-outbox";
import { BRACELET_TEAM_ICON, lostBraceletScanIcon, telegramIconUrl } from "@/lib/telegram/icons";
import type { ScanAccessLevel } from "@/lib/card-view";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n";
import { uniqueChats } from "@/lib/telegram/recipients";
import { hitLimit } from "@/lib/rate-limit";
import {
  braceletTeamMessage,
  callMessage,
  floodMessage,
  lostBraceletScanMessage,
  locationMessage,
  pinAttemptsMessage,
  scanMessage,
  seizureMessage,
  type BraceletTeamEvent,
  type CallTarget,
} from "@/lib/telegram/messages";
import type { SeizureEvent } from "@/lib/seizure";

/**
 * Уведомления владельцу и приглашённым получателям. Все функции глотают ошибки: сбой Telegram или БД
 * не должен мешать человеку рядом увидеть карточку.
 */

async function notificationSettings(ownerId: string) {
  const admin = createAdminClient();
  const [profile, recipients] = await Promise.all([
    admin.from("profiles").select("telegram_chat_id, notification_locale, public_scan_sound").eq("id", ownerId).maybeSingle(),
    admin.from("telegram_recipients").select("chat_id").eq("owner_id", ownerId),
  ]);
  if (profile.error) throw profile.error;
  if (recipients.error) throw recipients.error;
  const lang = profile.data?.notification_locale;
  return {
    chats: uniqueChats([profile.data?.telegram_chat_id ?? null, ...(recipients.data ?? []).map((r) => r.chat_id)]),
    locale: isLocale(lang) ? lang : DEFAULT_LOCALE,
    sound: profile.data?.public_scan_sound ?? false,
  };
}

/** Чат владельца и чаты приглашённых получателей, без повторов. */
export async function recipientChats(ownerId: string): Promise<number[]> {
  return (await notificationSettings(ownerId)).chats;
}

/**
 * Подключено ли хоть одно уведомление (чат владельца или получатель).
 * Экстренный доступ без кода защищён только уведомлением, поэтому без чатов он
 * не работает. Смотрим на привязку в базе, а не на токен бота: так проверка
 * одинакова в продакшене и в тестах.
 */
export async function hasNotificationChats(ownerId: string): Promise<boolean> {
  return isTelegramConfigured() && (await recipientChats(ownerId)).length > 0;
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
async function urgentAllowed(
  cardId: string,
  personName: string,
  chats: number[],
  locale: Locale,
  client?: string,
  limit: "urgentCard" | "medicalCard" = "urgentCard",
): Promise<boolean> {
  // Сначала доля клиента: сверх неё его события в общий потолок не попадают,
  // поэтому один человек не может израсходовать потолок за всех.
  if (client && (await hitLimit("urgentClient", cardId, client)) !== "allowed") {
    console.warn("[notify] urgent client share reached for card", cardId);
    return false;
  }
  const result = await hitLimit(limit, cardId);
  if (result === "allowed") return true;
  if (result === "first_over") {
    const text = floodMessage(personName, new Date(), locale);
    await scheduleTelegram(cardId, chats, { text });
  }
  console.warn("[notify] urgent limit reached for card", cardId);
  return false;
}

/**
 * Открытие карточки. Обычные открытия — не чаще раза в 60 секунд на карточку.
 * Режим «Пропал» — срочный, под общим потолком. Экстренный доступ и вход по ПИН —
 * под своим: владелец должен узнать об открытии медданных, даже если тот же
 * человек уже израсходовал срочные уведомления звонками или таймером.
 */
export async function notifyScan(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  level: ScanAccessLevel;
  /** Режим «Пропал»: обычное открытие тоже срочное. */
  missing?: boolean;
  /** Ключ клиента (HMAC адреса) для его доли в потолке срочных уведомлений. */
  client?: string;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const { chats, locale, sound } = await notificationSettings(params.ownerId);
    if (chats.length === 0) return;

    const isMissing = Boolean(params.missing);
    const regularScan = params.level === "public" && !isMissing;
    const medical = params.level !== "public";

    if (regularScan) {
      const admin = createAdminClient();
      const { data: claimed, error } = await admin.rpc("claim_scan_notification", {
        p_card_id: params.cardId,
        p_seconds: 60,
      });
      if (error) throw error;
      if (!claimed) return; // антидребезг
    } else if (!(await urgentAllowed(params.cardId, params.personName, chats, locale,
      medical ? undefined : params.client, medical ? "medicalCard" : "urgentCard"))) {
      return;
    }

    const text = scanMessage(params.personName, new Date(), params.level, isMissing, locale, sound);
    await scheduleTelegram(params.cardId, chats, { text, silent: regularScan && !sound });
  } catch {
    console.error("[notify] could not queue scan");
  }
}

/** Сканирующий нажал «Позвонить» или 103/112 — срочно, со звуком. */
export async function notifyCall(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  target: CallTarget;
  contactName: string | null;
  client?: string;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const { chats, locale } = await notificationSettings(params.ownerId);
    if (chats.length === 0 || !(await urgentAllowed(params.cardId, params.personName, chats, locale, params.client))) return;
    const text = callMessage(params.personName, new Date(), params.target, params.contactName, locale);
    await scheduleTelegram(params.cardId, chats, { text });
  } catch {
    console.error("[notify] could not queue call");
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
  client?: string;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const { chats, locale } = await notificationSettings(params.ownerId);
    if (chats.length === 0 || !(await urgentAllowed(params.cardId, params.personName, chats, locale, params.client))) return;
    const text = seizureMessage(params.personName, new Date(), params.event, {
      minutes: params.minutes,
      durationS: params.durationS,
    }, locale);
    await scheduleTelegram(params.cardId, chats, { text });
  } catch {
    console.error("[notify] could not queue seizure");
  }
}

/**
 * Неверные ПИН подряд с разных клиентов: возможно, код медика подбирают.
 * Не чаще раза в час на карточку, тихо не бывает — это срочно.
 */
export async function notifyPinFailures(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  attempts: number;
}): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    const { chats, locale } = await notificationSettings(params.ownerId);
    if (chats.length === 0) return;
    if ((await hitLimit("pinAlert", params.cardId)) !== "allowed") return;
    await scheduleTelegram(params.cardId, chats, { text: pinAttemptsMessage(params.personName, new Date(), params.attempts, locale) });
  } catch {
    console.error("[notify] could not queue pin warning");
  }
}

/**
 * Задания сохраняются той же транзакцией, что и геопозиция. Геопозиция не
 * упирается в общий потолок срочных уведомлений: у неё свои лимиты (3 с клиента
 * и 20 на карточку за 10 минут), и это самая ценная тревога для родителя —
 * её нельзя заглушить, израсходовав потолок звонками или таймером.
 */
export async function prepareLocationNotification(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
}) {
  if (!isTelegramConfigured()) return { delivery: "not_linked" as const };
  const { chats, locale } = await notificationSettings(params.ownerId);
  if (chats.length === 0) return { delivery: "not_linked" as const };
  const text = locationMessage(params.personName, new Date(), params.lat, params.lng, params.accuracyM, locale);
  return buildTelegramBatch(params.cardId, chats, {
    text,
    location: { lat: params.lat, lng: params.lng, accuracyM: params.accuracyM },
  });
}

/** Чат команды Meder (TELEGRAM_ALERT_CHAT_ID); null — не настроен. */
export function teamChatId(value = process.env.TELEGRAM_ALERT_CHAT_ID): number | null {
  const chatId = Number(value);
  return Number.isSafeInteger(chatId) && chatId !== 0 ? chatId : null;
}

/** Можно ли написать команде: бот настроен и чат команды задан. */
export function canNotifyTeam(): boolean {
  return isTelegramConfigured() && teamChatId() !== null;
}

/**
 * Сообщение команде о браслете. Своя очередь team_outbox с повторами в
 * течение суток: общая доставляет только в чаты владельца и получателей.
 * Ошибки глотаются.
 */
export async function notifyTeamBracelet(params: {
  event: BraceletTeamEvent;
  cardId: string;
  ownerId: string;
  personName: string;
  /** Почта владельца, если уже известна (иначе берём из Auth). */
  ownerEmail?: string | null;
  /** Браслет ещё не заблокирован: когда заблокируется. */
  blockAt?: Date | null;
}): Promise<void> {
  try {
    const chatId = teamChatId();
    if (!canNotifyTeam() || chatId === null) return;
    const admin = createAdminClient();
    const [profile, authUser] = await Promise.all([
      admin.from("profiles").select("display_name").eq("id", params.ownerId).maybeSingle(),
      params.ownerEmail === undefined ? admin.auth.admin.getUserById(params.ownerId) : null,
    ]);
    const ownerEmail = params.ownerEmail !== undefined ? params.ownerEmail : authUser?.data.user?.email ?? null;
    const text = braceletTeamMessage(params.event, {
      personName: params.personName,
      ownerName: profile.data?.display_name ?? null,
      ownerEmail,
      cardId: params.cardId,
      blockAt: params.blockAt ?? null,
    }, new Date());
    await scheduleTeamMessage(params.cardId, chatId, text, telegramIconUrl(BRACELET_TEAM_ICON[params.event]));
  } catch {
    console.error("[notify] could not queue bracelet message to the team");
  }
}

/**
 * Кто-то коснулся потерянного браслета. Владельцу и получателям — срочно,
 * под общим потолком; команде — если владелец разрешил, не чаще 3 раз в час.
 */
export async function notifyLostBraceletScan(params: {
  cardId: string;
  ownerId: string;
  personName: string;
  notifyTeam: boolean;
  /** Когда браслет перестанет открывать карточку; в будущем — ещё не заблокирован. */
  blockAt: string;
  client?: string;
}): Promise<void> {
  const now = new Date();
  const blockAt = new Date(params.blockAt);
  // Ещё не заблокирован: в сообщении — когда заблокируется.
  const pendingUntil = now < blockAt ? blockAt : null;
  try {
    if (!isTelegramConfigured()) return;
    const { chats, locale } = await notificationSettings(params.ownerId);
    if (chats.length > 0 && (await urgentAllowed(params.cardId, params.personName, chats, locale, params.client))) {
      const text = lostBraceletScanMessage(params.personName, now, locale, pendingUntil);
      const image = telegramIconUrl(lostBraceletScanIcon(pendingUntil !== null));
      await scheduleTelegram(params.cardId, chats, image ? { text, image } : { text });
    }
  } catch {
    console.error("[notify] could not queue lost bracelet scan");
  }
  if (params.notifyTeam && (await hitLimit("braceletTeam", params.cardId).catch(() => "limited")) === "allowed") {
    await notifyTeamBracelet({
      event: "scan",
      cardId: params.cardId,
      ownerId: params.ownerId,
      personName: params.personName,
      blockAt: pendingUntil,
    });
  }
}
