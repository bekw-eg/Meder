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
  const word = String(formData.get("confirm") ?? "").trim().toUpperCase();
  if (!["УДАЛИТЬ", "DELETE", "ЖОЮ"].includes(word)) {
    return { error: "Чтобы подтвердить, введите показанное слово." };
  }

  const admin = createAdminClient();
  const storage = admin.storage.from(CARD_PHOTOS_BUCKET);
  const batchSize = 100;
  try {
    // Сначала отвязываем фото: если удаление прервётся на полпути, карточка не
    // должна ссылаться на пропавший файл. Одна такая ссылка останавливает
    // резервную копию фотографий всех аккаунтов.
    const { error: unlinkError } = await admin.from("cards").update({ photo_path: null })
      .eq("owner_id", user.id).not("photo_path", "is", null);
    if (unlinkError) throw unlinkError;
    // Удаляем и файлы, которые уже не привязаны к карточкам после прошлых загрузок.
    // Обход в ширину с явной очередью: Storage отдаёт вложенные папки как записи
    // без id, они добавляются в конец очереди и обрабатываются следующими.
    const queue = [user.id];
    while (queue.length > 0) {
      const folder = queue.shift()!;
      const paths: string[] = [];
      for (let offset = 0; ; offset += batchSize) {
        const { data: items, error } = await storage.list(folder, {
          limit: batchSize, offset, sortBy: { column: "name", order: "asc" },
        });
        if (error) throw error;
        for (const item of items) {
          const path = `${folder}/${item.name}`;
          if (item.id) paths.push(path);
          else queue.push(path);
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

  // Порядок намеренный: сначала фото, потом пользователь. Если удалить
  // пользователя первым, каскад сотрёт карточки, и фото останутся в Storage без
  // владельца. Обратная сторона: если deleteUser ниже не удастся, фото уже
  // удалены, а аккаунт и карточки остались — карточки будут без фото, владелец
  // может загрузить их заново или повторить удаление аккаунта. Файл, который
  // успели загрузить в этот момент, через сутки удалит sweepOrphanPhotos().
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account] delete failed", error.message);
    return { error: "Не удалось удалить аккаунт. Попробуйте позже." };
  }

  await supabase.auth.signOut();
  redirect("/?account=deleted");
}
