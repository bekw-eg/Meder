"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CARD_PHOTOS_BUCKET } from "@/lib/card-photo";
import { createAdminClient } from "@/lib/supabase/admin";

export type DeleteAccountState = { error?: string };

/**
 * Полное удаление аккаунта. Удаление пользователя в auth.users каскадом
 * удаляет профиль, карточки, метки, контакты, журнал и коды Telegram.
 */
export async function deleteAccount(_prev: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  const { supabase, user } = await requireUser();
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "УДАЛИТЬ") {
    return { error: "Чтобы подтвердить, введите слово УДАЛИТЬ." };
  }

  const admin = createAdminClient();
  const { data: cardPhotos } = await admin.from("cards").select("photo_path").eq("owner_id", user.id);
  const paths = (cardPhotos ?? []).map((row) => row.photo_path).filter((p): p is string => Boolean(p));

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account] delete failed", error.message);
    return { error: "Не удалось удалить аккаунт. Попробуйте позже." };
  }

  if (paths.length > 0) {
    try {
      const { error: storageError } = await admin.storage.from(CARD_PHOTOS_BUCKET).remove(paths);
      if (storageError) console.error("[account] storage cleanup failed", storageError.message);
    } catch (err) {
      console.error("[account] storage cleanup error", err instanceof Error ? err.message : err);
    }
  }

  await supabase.auth.signOut();
  redirect("/?account=deleted");
}
