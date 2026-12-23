import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createSignedCardPhotoUrl } from "@/lib/card-photo";
import type { ScanVia } from "@/lib/nfc";
import { normalizeCommunicator, type CommunicatorItem } from "@/lib/communicator";
import { isValidPublicCode } from "@/lib/codes";
import { braceletBlockAt, matchCode } from "@/lib/bracelet";
import {
  parsePublicFields,
  type AccessLevel,
  type CardRecord,
  type ContactRecord,
  type FlagRecord,
  type MedicAccessMode,
  type ScanAccessLevel,
} from "@/lib/card-view";

/**
 * Загрузка карточки для сканирующего. Работает через service_role,
 * поэтому всё, что уходит наружу, обязательно проходит через buildCardView().
 */
export interface LoadedCard {
  carrierRevision: string;
  card: CardRecord;
  photoPath: string | null;
  ownerId: string;
  pinHash: string | null;
  medicAccess: MedicAccessMode;
  /** Режим «Пропал» включён. */
  missing: boolean;
  /** Порог таймера приступа в минутах; null — таймер выключен. */
  seizureMinutes: number | null;
  /** Картинки коммуникатора; пусто — выключен. */
  communicator: CommunicatorItem[];
  flags: FlagRecord[];
  contacts: ContactRecord[];
}

/** Браслет, отмеченный потерянным: только то, что нужно для журнала и уведомлений. */
export interface LostBracelet {
  carrierRevision: string;
  cardId: string;
  ownerId: string;
  personName: string;
  /** Владелец разрешил сообщать команде Meder. */
  notifyTeam: boolean;
  /** Когда браслет перестанет (или перестал) открывать карточку, ISO. */
  blockAt: string;
}

export type CardLookup =
  | {
      kind: "card";
      loaded: LoadedCard;
      /** Открыли по NFC-метке браслета (его коду или старой метке с кодом QR). */
      viaBracelet: boolean;
      /** Браслет отмечен потерянным, но 30 минут ещё не прошли. */
      pendingLost: LostBracelet | null;
    }
  | { kind: "lostBracelet"; bracelet: LostBracelet };

/**
 * Карточка по коду из ссылки: коду QR или коду браслета. Браслет, отмеченный
 * потерянным, карточку не открывает. Отозванная и несуществующая карточка
 * выглядят одинаково (null).
 */
export async function lookupCardCode(code: string, via: ScanVia): Promise<CardLookup | null> {
  if (!isValidPublicCode(code)) return null;

  const admin = createAdminClient();
  // One indexed lookup, including the global switch and the per-object switch.
  const { data: carrier, error } = await admin
    .from("card_carriers")
    .select(
      "kind,label,revision,cards!inner(id, owner_id, public_code, bracelet_code, bracelet_lost_since, bracelet_notify_team, person_name, birth_year, birth_date, photo_url, photo_path, summary, do_list, dont_list, public_fields, pin_hash, medic_access, seizure_timer_minutes, missing_since, communicator, weight_kg, medications, rescue_meds, updated_at, is_active, medical_flags (type, note, visible_level, position), contacts (name, relation, phone, priority))",
    )
    .eq("code", code).eq("enabled", true).eq("cards.is_active", true)
    .maybeSingle();

  if (error) {
    console.error("[public-card] load failed", error.message);
    throw new Error("Не удалось загрузить карточку");
  }
  if (!carrier?.cards?.is_active) return null;
  const row = carrier.cards;
  // An NFC tag on a backpack is independent of the original bracelet.
  const match = carrier.kind === "extra" ? "card" : matchCode(row, code, via);
  if (!match) return null;

  // Метка старого образца несёт код QR с пометкой NFC. Отключённый в Meder ID
  // браслет не должен открываться и по ней.
  if (carrier.kind === "main" && via === "nfc") {
    const { data: bracelet, error: braceletError } = await admin
      .from("card_carriers").select("enabled").eq("card_id", row.id).eq("kind", "bracelet").maybeSingle();
    if (braceletError) {
      console.error("[public-card] bracelet check failed", braceletError.message);
      throw new Error("Не удалось загрузить карточку");
    }
    if (!bracelet?.enabled) return null;
  }

  const lostBracelet: LostBracelet | null = row.bracelet_lost_since
    ? {
        carrierRevision: carrier.revision,
        cardId: row.id,
        ownerId: row.owner_id,
        personName: row.person_name,
        notifyTeam: row.bracelet_notify_team,
        blockAt: braceletBlockAt(row.bracelet_lost_since).toISOString(),
      }
    : null;
  if (match === "lostBracelet" && lostBracelet) return { kind: "lostBracelet", bracelet: lostBracelet };

  return {
    kind: "card",
    viaBracelet: match === "bracelet" || match === "braceletLostPending",
    pendingLost: match === "braceletLostPending" ? lostBracelet : null,
    loaded: {
      carrierRevision: carrier.revision,
      card: {
        id: row.id,
        person_name: row.person_name,
        birth_year: row.birth_year,
        birth_date: row.birth_date,
        photo_url: row.photo_url,
        summary: row.summary,
        do_list: row.do_list,
        dont_list: row.dont_list,
        public_fields: row.public_fields,
        weight_kg: row.weight_kg,
        medications: row.medications,
        rescue_meds: row.rescue_meds,
        updated_at: row.updated_at,
      },
      photoPath: row.photo_path,
      ownerId: row.owner_id,
      pinHash: row.pin_hash,
      medicAccess: row.medic_access,
      missing: row.missing_since !== null,
      seizureMinutes: row.seizure_timer_minutes,
      communicator: normalizeCommunicator(row.communicator),
      flags: row.medical_flags,
      contacts: row.contacts,
    },
  };
}

/** Карточка для действий на странице (звонок, медик, геопозиция, таймер). */
export async function loadActiveCard(code: string): Promise<LoadedCard | null> {
  const found = await lookupCardCode(code, "qr");
  return found?.kind === "card" ? found.loaded : null;
}

export async function resolveCardPhotoForLevel(
  loaded: LoadedCard,
  level: AccessLevel,
): Promise<string | null> {
  if (loaded.card.photo_url) return loaded.card.photo_url;
  if (!loaded.photoPath) return null;
  if (level !== "medic" && !parsePublicFields(loaded.card.public_fields).photo) {
    return null;
  }
  return createSignedCardPhotoUrl(createAdminClient(), loaded.photoPath, loaded.ownerId);
}

export interface ScanLogResult {
  id: string | null;
  /** false — это повтор открытия в пределах окна, уведомлять не нужно. */
  isNew: boolean;
}

/**
 * Запись в журнал. Ошибка журнала не должна мешать показать карточку.
 * База объединяет повторы одного браузера до проверки лимита новых открытий.
 */
export async function logScan(
  cardId: string,
  level: ScanAccessLevel,
  userAgentShort: string | null,
  options: { via?: ScanVia; rateKey?: string; sessionHash?: string | null; carrierRevision?: string } = {},
): Promise<ScanLogResult> {
  try {
    const { data, error } = await createAdminClient().rpc("record_card_scan", {
      p_card_id: cardId,
      p_carrier_revision: options.carrierRevision,
      p_level: level,
      p_user_agent_short: userAgentShort ?? undefined,
      p_via: options.via,
      p_session_hash: options.sessionHash ?? undefined,
      p_rate_key: options.rateKey,
    }).single();
    if (error) throw error;
    return { id: data.scan_id, isNew: data.is_new };
  } catch (err) {
    console.error("[public-card] scan log failed", err instanceof Error ? err.message : err);
    // Без журнала всё равно уведомляем: лучше лишнее сообщение, чем пропущенное.
    return { id: null, isNew: true };
  }
}

export interface PinAttempt {
  status: "allowed" | "limited" | "error";
  /** Сколько попыток (с этой) за окно; 0, если неизвестно. */
  attempts: number;
}

/**
 * Атомарный общий потолок попыток ПИН на карточку: не более maxPerDay за сутки.
 * Лимит одного клиента (5 за 15 минут) проверяется отдельно в роуте.
 */
export async function registerPinAttempt(cardId: string, maxPerDay: number): Promise<PinAttempt> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("try_pin_attempt", {
    p_card_id: cardId,
    p_max: maxPerDay,
    p_window: "1 day",
  });
  if (error) {
    console.error("[public-card] pin attempt failed", error.message);
    // Если не можем проверить лимит — не пускаем (fail closed).
    return { status: "error", attempts: 0 };
  }
  if (data !== true) return { status: "limited", attempts: maxPerDay };
  const { count } = await admin
    .from("pin_attempts")
    .select("card_id", { count: "exact", head: true })
    .eq("card_id", cardId)
    .gt("attempted_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  return { status: "allowed", attempts: count ?? 0 };
}
