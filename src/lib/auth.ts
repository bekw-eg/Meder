import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Текущий пользователь, проверенный на сервере Supabase Auth. Иначе — на /login. */
export async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}

/** Безопасный путь возврата после входа: только внутренние адреса кабинета. */
export function safeNextPath(next: unknown): string {
  if (typeof next === "string" && /^\/dashboard(\/[A-Za-z0-9/_-]*)?$/.test(next)) {
    return next;
  }
  return "/dashboard";
}
