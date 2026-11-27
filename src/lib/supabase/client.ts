"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicSupabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Браузерный клиент: anon-ключ + сессия владельца.
 * Все запросы ограничены RLS; анонимный посетитель не видит ни одной таблицы.
 */
export function createClient() {
  const { url, anonKey } = publicSupabaseEnv();
  return createBrowserClient<Database>(url, anonKey);
}
