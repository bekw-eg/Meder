"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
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
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account] delete failed", error.message);
    return { error: "Не удалось удалить аккаунт. Попробуйте позже." };
  }
  await supabase.auth.signOut();
  redirect("/?account=deleted");
}
