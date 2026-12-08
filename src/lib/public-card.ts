import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createSignedCardPhotoUrl } from "@/lib/card-photo";
import type { ScanVia } from "@/lib/nfc";
import { normalizeCommunicator, type CommunicatorItem } from "@/lib/communicator";
import { isValidPublicCode } from "@/lib/codes";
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

export async function loadActiveCard(code: string): Promise<LoadedCard | null> {
  if (!isValidPublicCode(code)) return null;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("cards")
    .select(
      "id, owner_id, person_name, birth_year, birth_date, photo_url, photo_path, summary, do_list, dont_list, public_fields, pin_hash, medic_access, seizure_timer_minutes, missing_since, communicator, weight_kg, medications, rescue_meds, updated_at, is_active, medical_flags (type, note, visible_level, position), contacts (name, relation, phone, priority)",
    )
    .eq("public_code", code)
    .maybeSingle();

  if (error) {
    console.error("[public-card] load failed", error.message);
    throw new Error("Не удалось загрузить карточку");
  }
  // Отозванная и несуществующая карточка выглядят одинаково.
  if (!data || !data.is_active) return null;

  return {
    card: {
      id: data.id,
      person_name: data.person_name,
      birth_year: data.birth_year,
      birth_date: data.birth_date,
      photo_url: data.photo_url,
      summary: data.summary,
      do_list: data.do_list,
      dont_list: data.dont_list,
      public_fields: data.public_fields,
      weight_kg: data.weight_kg,
      medications: data.medications,
      rescue_meds: data.rescue_meds,
      updated_at: data.updated_at,
    },
    photoPath: data.photo_path,
    ownerId: data.owner_id,
    pinHash: data.pin_hash,
    medicAccess: data.medic_access,
    missing: data.missing_since !== null,
    seizureMinutes: data.seizure_timer_minutes,
    communicator: normalizeCommunicator(data.communicator),
    flags: data.medical_flags,
    contacts: data.contacts,
  };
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
  options: { via?: ScanVia; rateKey?: string; sessionHash?: string | null } = {},
): Promise<ScanLogResult> {
  try {
    const { data, error } = await createAdminClient().rpc("record_card_scan", {
      p_card_id: cardId,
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
