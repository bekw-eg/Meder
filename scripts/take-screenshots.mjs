// Снимает скриншоты для README с ЛОКАЛЬНОГО стенда на демо-данных из seed.sql.
//
//   npm run db:start          # локальный Supabase
//   npm run e2e:server        # в отдельном окне: dev-сервер на :3100
//   npm run screenshots
//
// Все данные на скриншотах выдуманные. Боевой сайт и облачную базу скрипт не
// трогает: адрес проверяется, ниже в коде.

import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3100";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname)) {
  throw new Error("Скриншоты снимаем только с локального стенда с выдуманными данными.");
}

const DEMO = { code: "demo-arman-7Kq2xP9m", cardId: "22222222-2222-4222-8222-222222222222", pin: "2468" };
const MOBILE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const out = "docs/screenshots";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "chrome" });

async function shot(page, name, options = {}) {
  // Индикатор dev-режима Next.js («N», «Rendering…») в документацию не нужен.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const original = page.viewportSize();
  await page.evaluate(() => document.fonts.ready);
  if (options.fullPage) {
    // Разместить липкую панель у конца документа, не перекрывая поля на длинном снимке.
    await page.setViewportSize({ width: original.width, height: await page.evaluate(() => document.body.scrollHeight) });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${out}/${name}.png`, animations: "disabled", caret: "initial", ...options });
  if (options.fullPage) await page.setViewportSize(original);
  console.log("  ", `${name}.png`);
}

async function responsiveShots(page, name) {
  const original = page.viewportSize();
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await shot(page, `${name}-${width}`, { scale: "css" });
  }
  await page.setViewportSize(original);
}

// --- Телефон: то, что видит сканирующий -------------------------------------
{
  const context = await browser.newContext({
    baseURL: base,
    viewport: { width: 360, height: 740 },
    userAgent: MOBILE_UA,
    locale: "ru-RU",
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  await page.goto("/");
  await shot(page, "01-landing-ru");
  await responsiveShots(page, "landing");

  await page.goto(`/c/${DEMO.code}`);
  await page.getByRole("heading", { level: 1 }).waitFor();
  await shot(page, "02-card-public-ru");
  await responsiveShots(page, "card");
  await shot(page, "02-card-public-ru-full", { fullPage: true });

  await page.getByTestId("language-toggle").click();
  await page.getByRole("button", { name: "Қазақша" }).click();
  await page.locator("html[lang=kk]").waitFor();
  await shot(page, "03-card-public-kk");

  await page.getByTestId("language-toggle").click();
  await page.getByRole("button", { name: "English" }).click();
  await page.locator("html[lang=en]").waitFor();
  await shot(page, "04-card-public-en");

  await page.getByTestId("language-toggle").click();
  await page.getByRole("button", { name: "Русский" }).click();
  await page.locator("html[lang=ru]").waitFor();
  await page.getByRole("button", { name: "Я медик — ввести код" }).click();
  await page.getByLabel("Код медика").fill(DEMO.pin);
  await page.getByRole("button", { name: "Открыть медицинские данные" }).click();
  await page.getByRole("heading", { name: "Данные для медика" }).waitFor();
  await shot(page, "05-medic-unlocked", { fullPage: true });

  await context.close();
}

// --- Компьютер: кабинет владельца ------------------------------------------
{
  const context = await browser.newContext({
    baseURL: base,
    viewport: { width: 1100, height: 800 },
    locale: "ru-RU",
  });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill("demo@meder.test");
  await page.getByLabel("Пароль", { exact: true }).fill("meder-demo-2026");
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(/\/dashboard$/);
  await page.locator("#cards-title").waitFor();
  await page.getByText("Проверяем связь").waitFor({ state: "hidden" });
  await shot(page, "06-dashboard");
  await responsiveShots(page, "dashboard");

  await page.goto(`/dashboard/cards/${DEMO.cardId}/qr`);
  await page.getByRole("heading", { name: /QR для печати/ }).waitFor();
  await shot(page, "07-qr-print");

  await page.goto(`/dashboard/cards/${DEMO.cardId}/edit`);
  await page.getByRole("heading", { name: "Данные карточки" }).waitFor();
  await responsiveShots(page, "edit");
  await shot(page, "08-card-edit", { fullPage: true });
  await context.close();
}

await browser.close();
console.log("Готово:", out);
