import "server-only";

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Текущий пользователь, проверенный на сервере Supabase Auth, или null без входа.
 * Недоступный сервер входа — это ошибка, а не выход: иначе кабинет отправлял бы
 * на /login, а /login обратно в кабинет.
 */
export const optionalUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (isAuthRetryableFetchError(error)) throw error;
  if (error || !data.user) return null;
  return { supabase, user: data.user };
});

/** То же, но без входа отправляет на /login. */
export async function requireUser() {
  return (await optionalUser()) ?? redirect("/login");
}

/**
 * id вошедшего пользователя или null. Для страницы карточки: владелец,
 * открывший свою карточку, — это предпросмотр, а не сканирование.
 * Без cookie сессии Supabase не вызывается вовсе (страница остаётся быстрой).
 */
export async function currentUserIdIfSignedIn(): Promise<string | null> {
  const store = await cookies();
  const hasSession = store.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (!hasSession) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    return typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  } catch {
    return null;
  }
}

export { safeNextPath } from "@/lib/safe-path";
