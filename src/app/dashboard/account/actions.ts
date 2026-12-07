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
  const storage = admin.storage.from(CARD_PHOTOS_BUCKET);
  const batchSize = 100;
  try {
    // Удаляем и файлы, которые уже не привязаны к карточкам после прошлых загрузок.
    const folders = [user.id];
    for (const folder of folders) {
      const paths: string[] = [];
      for (let offset = 0; ; offset += batchSize) {
        const { data: items, error } = await storage.list(folder, {
          limit: batchSize, offset, sortBy: { column: "name", order: "asc" },
        });
        if (error) throw error;
        for (const item of items) {
          const path = `${folder}/${item.name}`;
          if (item.id) paths.push(path);
          else folders.push(path);
        }
        if (items.length < batchSize) break;
      }
      for (let offset = 0; offset < paths.length; offset += batchSize) {
        const { error } = await storage.remove(paths.slice(offset, offset + batchSize));
        if (error) throw error;
      }
    }
  } catch {
    console.error("[account] storage cleanup failed");
    return { error: "Не удалось удалить все фото. Попробуйте удалить аккаунт ещё раз." };
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account] delete failed", error.message);
    return { error: "Не удалось удалить аккаунт. Попробуйте позже." };
  }

  await supabase.auth.signOut();
  redirect("/?account=deleted");
}
