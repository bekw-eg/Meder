// Запускает Next.js для e2e-тестов, подключённый к ЛОКАЛЬНОМУ Supabase.
// Переменные окружения заданы явно и перекрывают .env.local, поэтому тесты не
// могут случайно попасть в боевую базу или отправить сообщения настоящему боту.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { assertLocal, getLocalSupabase } from "./local-supabase.mjs";

const port = process.env.E2E_PORT ?? "3100";
const mode = process.env.E2E_SERVER_MODE === "production" ? "start" : "dev";
const supabase = getLocalSupabase();
assertLocal(supabase.url);

const bot = createServer((request, response) => {
  request.resume();
  if (request.method !== "POST" || !/^\/botmeder-e2e\/(sendMessage|sendLocation)$/.test(request.url)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": "application/json" }).end('{"ok":true}');
});
bot.listen(0, "127.0.0.1");
await once(bot, "listening");

const child = spawn("npx", ["next", mode, "-p", port], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
    NEXT_PUBLIC_SUPABASE_URL: supabase.url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabase.anonKey,
    SUPABASE_SERVICE_ROLE_KEY: supabase.serviceKey,
    // Только локальный имитатор. Значения из .env.local не используются.
    VERCEL: "",
    TELEGRAM_API_BASE: `http://127.0.0.1:${bot.address().port}`,
    TELEGRAM_BOT_TOKEN: "meder-e2e",
    TELEGRAM_BOT_USERNAME: "MederE2eBot",
    TELEGRAM_WEBHOOK_SECRET: "",
    CRON_SECRET: "",
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => bot.close(() => process.exit(code ?? 0)));
