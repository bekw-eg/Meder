// Запускает Next.js для e2e-тестов, подключённый к ЛОКАЛЬНОМУ Supabase.
// Переменные окружения заданы явно и перекрывают .env.local, поэтому тесты не
// могут случайно попасть в боевую базу или отправить сообщения настоящему боту.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { assertLocal, getLocalSupabase } from "./local-supabase.mjs";

const port = process.env.E2E_PORT ?? "3100";
const botPort = Number(process.env.E2E_BOT_PORT ?? Number(port) + 1);
const mode = process.env.E2E_SERVER_MODE === "production" ? "start" : "dev";
const supabase = getLocalSupabase();
assertLocal(supabase.url);

const deliveries = [];
const bot = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/requests") {
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(deliveries));
    return;
  }
  const method = /^\/botmeder-e2e\/(sendMessage|sendLocation)$/.exec(request.url)?.[1];
  if (request.method !== "POST" || !method) {
    response.writeHead(404).end();
    return;
  }
  try {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks));
    deliveries.push({ method, payload });
    response.writeHead(200, { "Content-Type": "application/json" }).end('{"ok":true}');
  } catch {
    response.writeHead(400).end();
  }
});
bot.listen(botPort, "127.0.0.1");
await once(bot, "listening");

// Фиктивный токен планировщика действует только на тестовом сервере этого компьютера.
const child = spawn("npx", ["next", mode, "-H", "127.0.0.1", "-p", port], {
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
    CRON_SECRET: "meder-e2e-local-cron",
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => bot.close(() => process.exit(code ?? 0)));
