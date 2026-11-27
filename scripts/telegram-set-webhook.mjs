// Регистрирует вебхук бота: Telegram будет присылать апдейты на
// <NEXT_PUBLIC_SITE_URL>/api/telegram/webhook с секретным заголовком.
//
// Запуск (Node 20+):
//   node --env-file=.env.local scripts/telegram-set-webhook.mjs
//
// Нужны TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET и NEXT_PUBLIC_SITE_URL (https).

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");

if (!token || !secret || !site) {
  console.error("Нужны TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET и NEXT_PUBLIC_SITE_URL.");
  process.exit(1);
}
if (!site.startsWith("https://")) {
  console.error("Telegram принимает вебхук только по https. Сейчас NEXT_PUBLIC_SITE_URL =", site);
  process.exit(1);
}
if (!/^[A-Za-z0-9_-]{1,256}$/.test(secret)) {
  console.error("TELEGRAM_WEBHOOK_SECRET: только A-Z, a-z, 0-9, _ и -, до 256 символов.");
  process.exit(1);
}

const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    url: `${site}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  }),
});
const body = await res.json();
console.log(body.ok ? `Вебхук установлен: ${site}/api/telegram/webhook` : body);
process.exit(body.ok ? 0 : 1);
