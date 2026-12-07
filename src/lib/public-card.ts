import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createSignedCardPhotoUrl } from "@/lib/card-photo";
import type { ScanVia } from "@/lib/nfc";
import { normalizeCommunicator, type CommunicatorItem } from "@/lib/communicator";
import { isValidPublicCode } from "@/lib/codes";
import { hitLimit } from "@/lib/rate-limit";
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
  return createSignedCardPhotoUrl(createAdminClient(), loaded.photoPath);
}

/**
 * Повторное открытие карточки с того же типа устройства за это время считаем
 * тем же сканированием: так переключение языка или перезагрузка страницы не
 * плодят записи в журнале, а кнопка геопозиции не теряет свой scanId.
 * Для экстренного доступа то же окно защищает родителя от повторных тревог,
 * если медик нажал кнопку дважды.
 */
const SAME_SCAN_WINDOW_MS = 30_000;

export interface ScanLogResult {
  id: string | null;
  /** false — это повтор открытия в пределах окна, уведомлять не нужно. */
  isNew: boolean;
}

/**
 * Запись в журнал. Ошибка журнала не должна мешать показать карточку.
 * clientKey — ключ клиента для лимита новых открытий (src/lib/rate-limit.ts):
 * сверх лимита открытие не пишется и уведомление не уходит, карточка
 * при этом показывается как обычно.
 */
export async function logScan(
  cardId: string,
  level: ScanAccessLevel,
  userAgentShort: string | null,
  via: ScanVia | null = null,
  clientKey: string | null = null,
): Promise<ScanLogResult> {
  try {
    const admin = createAdminClient();

    if (level === "public" || level === "emergency") {
      const base = admin
        .from("scan_log")
        .select("id")
        .eq("card_id", cardId)
        .eq("access_level", level)
        .gte("scanned_at", new Date(Date.now() - SAME_SCAN_WINDOW_MS).toISOString());
      const filtered =
        userAgentShort === null ? base.is("user_agent_short", null) : base.eq("user_agent_short", userAgentShort);
      const { data: existing } = await filtered.order("scanned_at", { ascending: false }).limit(1).maybeSingle();
      if (existing) return { id: existing.id, isNew: false };
    }

    if (clientKey && level === "public" && (await hitLimit("scan", cardId, clientKey)) !== "allowed") {
      return { id: null, isNew: false };
    }

    const { data, error } = await admin
      .from("scan_log")
      .insert({ card_id: cardId, access_level: level, user_agent_short: userAgentShort, via })
      .select("id")
      .single();
    if (error) throw error;
    return { id: data.id, isNew: true };
  } catch (err) {
    console.error("[public-card] scan log failed", err instanceof Error ? err.message : err);
    // Без журнала всё равно уведомляем: лучше лишнее сообщение, чем пропущенное.
    return { id: null, isNew: true };
  }
}

/** Атомарная проверка лимита: не более 5 попыток ПИН за 15 минут на карточку. */
export async function registerPinAttempt(cardId: string): Promise<"allowed" | "limited" | "error"> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("try_pin_attempt", { p_card_id: cardId });
  if (error) {
    console.error("[public-card] pin attempt failed", error.message);
    // Если не можем проверить лимит — не пускаем (fail closed).
    return "error";
  }
  return data === true ? "allowed" : "limited";
}
