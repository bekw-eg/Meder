// Параметры локального Supabase (Docker) для e2e-тестов.
// Ключи не хранятся в репозитории: берём их у запущенного стека
// (`supabase status`) или из переменных E2E_SUPABASE_URL / E2E_SUPABASE_ANON_KEY /
// E2E_SUPABASE_SERVICE_KEY (удобно для CI).

import { execFileSync } from "node:child_process";

export function getLocalSupabase() {
  const { E2E_SUPABASE_URL: url, E2E_SUPABASE_ANON_KEY: anonKey, E2E_SUPABASE_SERVICE_KEY: serviceKey } = process.env;
  if (url && anonKey && serviceKey) return { url, anonKey, serviceKey };

  let raw;
  try {
    raw = execFileSync("npx", ["supabase", "status", "-o", "json"], {
      encoding: "utf8",
      shell: process.platform === "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    throw new Error("Локальный Supabase не запущен. Выполните `npm run db:start` и повторите.");
  }
  const status = JSON.parse(raw.slice(raw.indexOf("{")));
  return {
    url: status.API_URL,
    anonKey: status.ANON_KEY ?? status.PUBLISHABLE_KEY,
    serviceKey: status.SERVICE_ROLE_KEY ?? status.SECRET_KEY,
  };
}

/** Тесты никогда не должны трогать боевую базу. */
export function assertLocal(url) {
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "[::1]", "::1"].includes(host)) {
    throw new Error(`e2e-тесты работают только с локальным Supabase, а не с ${host}`);
  }
}
