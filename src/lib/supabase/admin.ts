import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicSupabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Клиент с ключом service_role. ОБХОДИТ RLS.
 *
 * Только для сервера: публичный просмотр карточки (с фильтрацией полей),
 * запись в журнал, проверка ПИН, Telegram. Импорт "server-only" не даст
 * случайно подключить этот модуль в клиентский код.
 */
let cached: ReturnType<typeof createClient<Database>> | null = null;

export function createAdminClient() {
  if (cached) return cached;

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error("Не задана переменная окружения SUPABASE_SERVICE_ROLE_KEY (только сервер).");
  }
  const { url } = publicSupabaseEnv();

  cached = createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return cached;
}
