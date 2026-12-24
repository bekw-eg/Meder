"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { optionalUser, requireUser } from "@/lib/auth";
import { deleteCardPhoto, uploadCardPhoto } from "@/lib/card-photo";
import { braceletBlockAt } from "@/lib/bracelet";
import { generatePublicCode } from "@/lib/codes";
import { hasNotificationChats, notifyTeamBracelet } from "@/lib/notify";
import { hashPin } from "@/lib/pin";
import { parseCardForm, type CardFormValues, type FieldErrors } from "@/lib/validation/card";

export type CardFormState = { errors?: FieldErrors; signedOut?: boolean };

const GENERIC_ERROR = "Не удалось сохранить карточку. Попробуйте ещё раз.";
const PIN_REQUIRED = "Для режима «Только по ПИН-коду» задайте ПИН или выберите экстренный доступ.";
const CARD_CHANGED = "Карточку уже изменили. Обновите страницу, чтобы увидеть актуальные данные, и внесите правки ещё раз.";
const BREAK_GLASS_NEEDS_TELEGRAM =
  "Экстренный доступ без кода работает только с подключённым Telegram: иначе вы не узнаете, что кто-то открыл медданные. Подключите Telegram в разделе «Telegram» или выберите режим по ПИН-коду.";

/** Экстренный доступ без кода защищён только уведомлением — без чатов его не включаем. */
async function breakGlassError(medicAccess: string, userId: string): Promise<FieldErrors | null> {
  if (medicAccess !== "break_glass") return null;
  try {
    return (await hasNotificationChats(userId)) ? null : { medicAccess: BREAK_GLASS_NEEDS_TELEGRAM };
  } catch (err) {
    console.error("[cards] recipients check failed", err instanceof Error ? err.message : err);
    return { form: GENERIC_ERROR };
  }
}

/**
 * Ошибка пришла от самого PostgreSQL, а не от транспорта.
 *
 * SQLSTATE — всегда 5 символов из A-Z и 0-9 (23505, 40001, P0001…). Такой код
 * PostgREST передаёт, только если база выполнила запрос и откатила транзакцию,
 * поэтому сохранение точно не применилось и загруженное фото можно удалить.
 * Сетевые сбои и ошибки PostgREST/клиента приходят без кода или с кодом
 * другого вида (PGRST…, пустая строка): тогда транзакция могла и закоммититься,
 * и удалять фото нельзя — карточка может уже ссылаться на него.
 */
function isPostgresError(code: string | undefined): code is string {
  return typeof code === "string" && /^[A-Z0-9]{5}$/.test(code);
}

function extractPhotoFile(formData: FormData): File | null {
  const entry = formData.get("photo");
  if (entry instanceof File && entry.size > 0) return entry;
  return null;
}

function cardColumns(d: CardFormValues, photoPath: string | null) {
  return {
    person_name: d.personName,
    birth_year: d.birthYear,
    birth_date: d.birthDate,
    photo_path: photoPath,
    summary: d.summary,
    do_list: d.doList,
    dont_list: d.dontList,
    public_fields: { birth_year: d.showBirthYear, photo: Boolean(photoPath) && d.showPhoto },
    medic_access: d.medicAccess,
    seizure_timer_minutes: d.seizureTimer,
    communicator: d.communicator,
    weight_kg: d.weightKg,
    medications: d.medications,
    rescue_meds: d.rescueMeds,
    // Согласие подтверждается при каждом сохранении.
    consent_at: new Date().toISOString(),
  };
}

export async function createCard(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const session = await optionalUser();
  if (!session) return { signedOut: true };
  const { supabase, user } = session;
  const parsed = parseCardForm(formData);
  if (!parsed.success) {
    // Все ошибки сразу: иначе про ПИН человек узнаёт только со второй попытки.
    const noPin = formData.get("medicAccess") === "pin" && !formData.get("pin");
    return { errors: { ...parsed.errors, ...(noPin ? { pin: PIN_REQUIRED } : {}) } };
  }
  const d = parsed.data;
  if (d.medicAccess === "pin" && !d.pin) return { errors: { pin: PIN_REQUIRED } };
  const bgCreateError = await breakGlassError(d.medicAccess, user.id);
  if (bgCreateError) return { errors: bgCreateError };

  const pinHash = d.medicAccess === "pin" && d.pin ? await hashPin(d.pin) : null;
  const photoFile = extractPhotoFile(formData);
  let uploadedPath: string | null = null;
  if (photoFile) {
    const upload = await uploadCardPhoto(user.id, photoFile);
    if (!upload.ok) return { errors: { photo: upload.error } };
    uploadedPath = upload.path;
  }

  let cardId: string | null = null;
  // Коллизия 16-символьного случайного кода практически невозможна, но обрабатываем её.
  for (let attempt = 0; attempt < 3 && !cardId; attempt++) {
    const { data, error } = await supabase.rpc("save_card", {
      p_values: { ...cardColumns(d, uploadedPath), public_code: generatePublicCode(), pin_hash: pinHash },
      p_flags: d.flags,
      p_contacts: d.contacts,
    });
    if (data) cardId = data;
    else if (error?.code !== "23505") {
      console.error("[cards] create failed", error?.code);
      // Сбой транспорта может скрывать закоммиченное сохранение: фото удаляем только после подтверждённого отката.
      if (isPostgresError(error?.code)) await deleteCardPhoto(user.id, uploadedPath);
      return { errors: { form: GENERIC_ERROR } };
    }
  }
  if (!cardId) {
    await deleteCardPhoto(user.id, uploadedPath);
    return { errors: { form: GENERIC_ERROR } };
  }

  revalidatePath("/dashboard");
  redirect(`/dashboard/cards/${cardId}/qr?done=created`);
}

export async function updateCard(
  cardId: string,
  expectedUpdatedAt: string,
  _prev: CardFormState,
  formData: FormData,
): Promise<CardFormState> {
  const session = await optionalUser();
  if (!session) return { signedOut: true };
  const { supabase, user } = session;
  const parsed = parseCardForm(formData);
  if (!parsed.success) return { errors: parsed.errors };
  const d = parsed.data;

  const { data: existing, error: fetchError } = await supabase
    .from("cards")
    .select("photo_path, pin_hash, updated_at")
    .eq("id", cardId)
    .maybeSingle();
  if (fetchError || !existing) {
    console.error("[cards] load existing failed", fetchError?.code);
    return { errors: { form: GENERIC_ERROR } };
  }
  if (existing.updated_at !== expectedUpdatedAt) return { errors: { form: CARD_CHANGED } };

  // В режиме ПИН без кода медик не открыл бы данные вовсе.
  const willHavePin = Boolean(d.pin) || (Boolean(existing.pin_hash) && !d.removePin);
  if (d.medicAccess === "pin" && !willHavePin) return { errors: { pin: PIN_REQUIRED } };
  const bgUpdateError = await breakGlassError(d.medicAccess, user.id);
  if (bgUpdateError) return { errors: bgUpdateError };

  const pinHash = d.medicAccess === "pin" && d.pin ? await hashPin(d.pin) : null;
  const oldPhotoPath = existing.photo_path;
  const photoFile = extractPhotoFile(formData);
  let newlyUploadedPath: string | null = null;
  let nextPhotoPath: string | null = oldPhotoPath;

  if (photoFile) {
    const upload = await uploadCardPhoto(user.id, photoFile);
    if (!upload.ok) return { errors: { photo: upload.error } };
    newlyUploadedPath = upload.path;
    nextPhotoPath = upload.path;
  } else if (d.removePhoto) {
    nextPhotoPath = null;
  }

  const { data, error } = await supabase.rpc("save_card", {
    p_card_id: cardId,
    p_expected_updated_at: expectedUpdatedAt,
    p_values: { ...cardColumns(d, nextPhotoPath), pin_hash: pinHash },
    p_flags: d.flags,
    p_contacts: d.contacts,
  });
  if (error || !data) {
    if (isPostgresError(error?.code)) await deleteCardPhoto(user.id, newlyUploadedPath);
    if (error?.code === "40001") return { errors: { form: CARD_CHANGED } };
    console.error("[cards] update failed", error?.code);
    return { errors: { form: GENERIC_ERROR } };
  }

  if (oldPhotoPath && oldPhotoPath !== nextPhotoPath) {
    await deleteCardPhoto(user.id, oldPhotoPath);
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/cards/${cardId}/edit`);
  redirect(`/dashboard/cards/${cardId}/edit?saved=updated`);
}

/** Что владелец видел на странице, когда нажал кнопку. */
export interface SeenBracelet {
  code: string;
  lostSince: string | null;
}

/** Страница устарела: ничего не меняем и показываем текущее состояние. */
function staleCarrier(cardId: string): never {
  revalidatePath("/dashboard");
  redirect(`/dashboard/cards/${cardId}/qr?done=stale`);
}

/**
 * Перевыпуск QR: новый случайный код. Старая наклейка сразу перестаёт
 * открывать карточку (по старому коду — «карточка не найдена»).
 * seenCode — код на странице владельца: старая вкладка не должна отключить
 * наклейки, которые уже напечатали с новым кодом.
 */
export async function reissueCode(cardId: string, seenCode: string): Promise<void> {
  const { supabase } = await requireUser();
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
      .from("cards")
      .update({ public_code: generatePublicCode() })
      .eq("id", cardId)
      .eq("public_code", seenCode)
      .select("id")
      .maybeSingle();
    if (data) {
      revalidatePath("/dashboard");
      redirect(`/dashboard/cards/${cardId}/qr?done=reissued`);
    }
    if (!error) staleCarrier(cardId);
    if (error?.code !== "23505") {
      console.error("[cards] reissue failed", error?.message);
      break;
    }
  }
  throw new Error("Не удалось перевыпустить код");
}

/** Отключить или снова включить QR, не меняя код. */
export async function setCardActive(cardId: string, active: boolean): Promise<void> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("cards")
    .update({ is_active: active })
    .eq("id", cardId)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    console.error("[cards] set active failed", error?.message);
    throw new Error("Не удалось изменить статус QR");
  }
  revalidatePath("/dashboard");
  redirect(`/dashboard/cards/${cardId}/qr?done=${active ? "activated" : "revoked"}`);
}

/** Режим «Пропал»: включить (сейчас) или выключить («Нашёлся»). */
export async function setCardMissing(cardId: string, missing: boolean): Promise<void> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("cards")
    .update({ missing_since: missing ? new Date().toISOString() : null })
    .eq("id", cardId)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    console.error("[cards] set missing failed", error?.message);
    throw new Error("Не удалось изменить режим «Пропал»");
  }
  revalidatePath("/dashboard");
}

/**
 * Браслет потерян (lost = true) или нашёлся. Код QR не меняется: наклейка
 * работает, а по коду браслета через 30 минут (src/lib/bracelet.ts)
 * начинает открываться заглушка без данных, если владелец не отменит.
 * notifyTeam — владелец разрешил сообщить команде Meder, чтобы она связалась с ним.
 * seen — состояние на странице: повтор из старой вкладки иначе начал бы
 * 30 минут заново и снова открыл данные по заблокированному браслету.
 */
export async function setBraceletLost(cardId: string, seen: SeenBracelet, lost: boolean, notifyTeam = false): Promise<void> {
  const { supabase, user } = await requireUser();
  const { data: before } = await supabase
    .from("cards")
    .select("id, person_name, bracelet_notify_team")
    .eq("id", cardId)
    .maybeSingle();
  if (!before) throw new Error("Не удалось изменить статус браслета");

  const teamWasNotified = before.bracelet_notify_team;
  const lostSince = new Date().toISOString();
  const update = supabase
    .from("cards")
    .update({
      bracelet_lost_since: lost ? lostSince : null,
      bracelet_notify_team: lost && notifyTeam,
    })
    .eq("id", cardId)
    .eq("bracelet_code", seen.code);
  const { data, error } = await (seen.lostSince === null
    ? update.is("bracelet_lost_since", null)
    : update.eq("bracelet_lost_since", seen.lostSince)
  ).select("id").maybeSingle();
  if (error) {
    console.error("[cards] set bracelet status failed", error.message);
    throw new Error("Не удалось изменить статус браслета");
  }
  if (!data) staleCarrier(cardId);

  // Команде пишем о потере, если разрешили, и о находке, если о потере ей писали.
  if (lost ? notifyTeam : teamWasNotified) {
    after(() => notifyTeamBracelet({
      event: lost ? "lost" : "found",
      cardId,
      ownerId: user.id,
      personName: before.person_name,
      ownerEmail: user.email ?? null,
      blockAt: lost ? braceletBlockAt(lostSince) : null,
    }));
  }
  revalidatePath("/dashboard");
  redirect(`/dashboard/cards/${cardId}/qr?done=${lost ? "braceletLost" : "braceletFound"}`);
}

/**
 * Новый код браслета: старая метка сразу перестаёт открывать карточку, на
 * новую записывается новая ссылка. Отметка о потере снимается — старый код
 * уже ничего не открывает.
 */
export async function reissueBraceletCode(cardId: string, seenCode: string): Promise<void> {
  const { supabase, user } = await requireUser();
  const { data: before } = await supabase
    .from("cards")
    .select("person_name, bracelet_notify_team")
    .eq("id", cardId)
    .maybeSingle();
  if (!before) throw new Error("Не удалось выпустить новый код браслета");
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
      .from("cards")
      .update({ bracelet_code: generatePublicCode(), bracelet_lost_since: null, bracelet_notify_team: false })
      .eq("id", cardId)
      .eq("bracelet_code", seenCode)
      .select("id")
      .maybeSingle();
    if (data) {
      // Команде, которой писали о потере, — что случай закрыт новым кодом.
      if (before.bracelet_notify_team) {
        after(() => notifyTeamBracelet({
          event: "reissued",
          cardId,
          ownerId: user.id,
          personName: before.person_name,
          ownerEmail: user.email ?? null,
        }));
      }
      revalidatePath("/dashboard");
      redirect(`/dashboard/cards/${cardId}/qr?done=braceletReissued`);
    }
    if (!error) staleCarrier(cardId);
    // 23505 — код занят, 23514 — совпал с кодом QR: пробуем другой.
    if (error?.code !== "23505" && error?.code !== "23514") {
      console.error("[cards] bracelet reissue failed", error?.message);
      break;
    }
  }
  throw new Error("Не удалось выпустить новый код браслета");
}

export async function deleteCard(cardId: string): Promise<void> {
  const { supabase, user } = await requireUser();
  const { data: deleted, error } = await supabase.from("cards").delete().eq("id", cardId).select("photo_path").maybeSingle();
  if (error) {
    console.error("[cards] delete failed", error.message);
    throw new Error("Не удалось удалить карточку");
  }
  await deleteCardPhoto(user.id, deleted?.photo_path);
  revalidatePath("/dashboard");
  redirect("/dashboard?deleted=1");
}
