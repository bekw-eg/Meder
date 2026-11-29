// Запускает dev-сервер Next.js для e2e-тестов, подключённый к ЛОКАЛЬНОМУ Supabase.
// Переменные окружения заданы явно и перекрывают .env.local, поэтому тесты не
// могут случайно попасть в боевую базу или отправить сообщения настоящему боту.

import { spawn } from "node:child_process";
import { assertLocal, getLocalSupabase } from "./local-supabase.mjs";

const port = process.env.E2E_PORT ?? "3100";
const supabase = getLocalSupabase();
assertLocal(supabase.url);

const child = spawn("npx", ["next", "dev", "-p", port], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
    NEXT_PUBLIC_SUPABASE_URL: supabase.url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabase.anonKey,
    SUPABASE_SERVICE_ROLE_KEY: supabase.serviceKey,
    // Пустые значения: Next не подставит настоящий токен из .env.local.
    TELEGRAM_BOT_TOKEN: "",
    TELEGRAM_BOT_USERNAME: "",
    TELEGRAM_WEBHOOK_SECRET: "",
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 0));
