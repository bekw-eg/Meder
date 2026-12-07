"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { deleteCardPhoto, uploadCardPhoto } from "@/lib/card-photo";
import { generatePublicCode } from "@/lib/codes";
import { hasNotificationChats } from "@/lib/notify";
import { hashPin } from "@/lib/pin";
import type { Json, TablesUpdate } from "@/lib/supabase/database.types";
import { parseCardForm, type CardFormValues, type FieldErrors } from "@/lib/validation/card";

export type CardFormState = { errors?: FieldErrors };

const GENERIC_ERROR = "Не удалось сохранить карточку. Попробуйте ещё раз.";
const PIN_REQUIRED = "Для режима «Только по ПИН-коду» задайте ПИН или выберите экстренный доступ.";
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
  const { supabase, user } = await requireUser();
  const parsed = parseCardForm(formData);
  if (!parsed.success) return { errors: parsed.errors };
  const d = parsed.data;
  if (d.medicAccess === "pin" && !d.pin) return { errors: { pin: PIN_REQUIRED } };
  const bgCreateError = await breakGlassError(d.medicAccess, user.id);
  if (bgCreateError) return { errors: bgCreateError };

  const photoFile = extractPhotoFile(formData);
  let uploadedPath: string | null = null;
  if (photoFile) {
    const upload = await uploadCardPhoto(supabase, user.id, photoFile);
    if (!upload.ok) return { errors: { photo: upload.error } };
    uploadedPath = upload.path;
  }

  const pinHash = d.medicAccess === "pin" && d.pin ? await hashPin(d.pin) : null;

  let cardId: string | null = null;
  // Коллизия 16-символьного случайного кода практически невозможна, но обрабатываем её.
  for (let attempt = 0; attempt < 3 && !cardId; attempt++) {
    const { data, error } = await supabase
      .from("cards")
      .insert({ ...cardColumns(d, uploadedPath), public_code: generatePublicCode(), owner_id: user.id, pin_hash: pinHash })
      .select("id")
      .single();
    if (data) cardId = data.id;
    else if (error?.code !== "23505") {
      console.error("[cards] insert failed", error?.message);
      await deleteCardPhoto(supabase, uploadedPath);
      return { errors: { form: GENERIC_ERROR } };
    }
  }
  if (!cardId) {
    await deleteCardPhoto(supabase, uploadedPath);
    return { errors: { form: GENERIC_ERROR } };
  }

  const { error: detailsError } = await supabase.rpc("replace_card_details", {
    p_card_id: cardId,
    p_flags: d.flags as unknown as Json,
    p_contacts: d.contacts as unknown as Json,
  });
  if (detailsError) {
    console.error("[cards] details failed", detailsError.message);
    await supabase.from("cards").delete().eq("id", cardId);
    await deleteCardPhoto(supabase, uploadedPath);
    return { errors: { form: GENERIC_ERROR } };
  }

  revalidatePath("/dashboard");
  redirect(`/dashboard/cards/${cardId}/qr?done=created`);
}

export async function updateCard(
  cardId: string,
  _prev: CardFormState,
  formData: FormData,
): Promise<CardFormState> {
  const { supabase, user } = await requireUser();
  const parsed = parseCardForm(formData);
  if (!parsed.success) return { errors: parsed.errors };
  const d = parsed.data;

  const { data: existing, error: fetchError } = await supabase
    .from("cards")
    .select("photo_path, pin_hash")
    .eq("id", cardId)
    .maybeSingle();
  if (fetchError || !existing) {
    console.error("[cards] load existing failed", fetchError?.message);
    return { errors: { form: GENERIC_ERROR } };
  }

  // В режиме ПИН без кода медик не открыл бы данные вовсе.
  const willHavePin = Boolean(d.pin) || (Boolean(existing.pin_hash) && !d.removePin);
  if (d.medicAccess === "pin" && !willHavePin) return { errors: { pin: PIN_REQUIRED } };
  const bgUpdateError = await breakGlassError(d.medicAccess, user.id);
  if (bgUpdateError) return { errors: bgUpdateError };

  const oldPhotoPath = existing.photo_path;
  const photoFile = extractPhotoFile(formData);
  let newlyUploadedPath: string | null = null;
  let nextPhotoPath: string | null = oldPhotoPath;

  if (photoFile) {
    const upload = await uploadCardPhoto(supabase, user.id, photoFile);
    if (!upload.ok) return { errors: { photo: upload.error } };
    newlyUploadedPath = upload.path;
    nextPhotoPath = upload.path;
  } else if (d.removePhoto) {
    nextPhotoPath = null;
  }

  const patch: TablesUpdate<"cards"> = cardColumns(d, nextPhotoPath);
  // ПИН меняем только в режиме ПИН: в экстренном режиме поле скрыто.
  if (d.medicAccess === "pin") {
    if (d.removePin) patch.pin_hash = null;
    else if (d.pin) patch.pin_hash = await hashPin(d.pin);
  }

  // RLS гарантирует, что обновится только своя карточка.
  const { data, error } = await supabase.from("cards").update(patch).eq("id", cardId).select("id").maybeSingle();
  if (error || !data) {
    console.error("[cards] update failed", error?.message);
    await deleteCardPhoto(supabase, newlyUploadedPath);
    return { errors: { form: GENERIC_ERROR } };
  }

  const { error: detailsError } = await supabase.rpc("replace_card_details", {
    p_card_id: cardId,
    p_flags: d.flags as unknown as Json,
    p_contacts: d.contacts as unknown as Json,
  });
  // Карточка уже обновлена и ссылается на nextPhotoPath, поэтому замену фото
  // доводим до конца и при ошибке меток: иначе удалили бы фото, на которое она ссылается.
  if (oldPhotoPath && oldPhotoPath !== nextPhotoPath) {
    await deleteCardPhoto(supabase, oldPhotoPath);
  }

  if (detailsError) {
    console.error("[cards] details failed", detailsError.message);
    revalidatePath(`/dashboard/cards/${cardId}/edit`);
    return { errors: { form: GENERIC_ERROR } };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/cards/${cardId}/edit`);
  redirect(`/dashboard/cards/${cardId}/edit?saved=updated`);
}

/**
 * Перевыпуск QR: новый случайный код. Старая наклейка сразу перестаёт
 * открывать карточку (по старому коду — «карточка не найдена»).
 */
export async function reissueCode(cardId: string): Promise<void> {
  const { supabase } = await requireUser();
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
      .from("cards")
      .update({ public_code: generatePublicCode() })
      .eq("id", cardId)
      .select("id")
      .maybeSingle();
    if (data) {
      revalidatePath("/dashboard");
      redirect(`/dashboard/cards/${cardId}/qr?done=reissued`);
    }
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

export async function deleteCard(cardId: string): Promise<void> {
  const { supabase } = await requireUser();
  const { data: existing } = await supabase.from("cards").select("photo_path").eq("id", cardId).maybeSingle();
  const { error } = await supabase.from("cards").delete().eq("id", cardId);
  if (error) {
    console.error("[cards] delete failed", error.message);
    throw new Error("Не удалось удалить карточку");
  }
  await deleteCardPhoto(supabase, existing?.photo_path);
  revalidatePath("/dashboard");
  redirect("/dashboard?deleted=1");
}
