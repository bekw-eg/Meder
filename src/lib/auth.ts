import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Текущий пользователь, проверенный на сервере Supabase Auth. Иначе — на /login. */
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
});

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
