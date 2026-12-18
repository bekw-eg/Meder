import { defineConfig } from "@playwright/test";

const port = process.env.E2E_PORT ?? "3100";

// Мобильный Chrome без пометки "Headless": иначе сервер примет посетителя за
// бота превью ссылок и не запишет открытие в журнал.
const MOBILE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    // Установленный Google Chrome: не нужно скачивать браузер Playwright.
    // В CI: `npx playwright install chromium` и E2E_CHANNEL=chromium.
    channel: process.env.E2E_CHANNEL ?? "chrome",
    viewport: { width: 360, height: 740 },
    userAgent: MOBILE_UA,
    locale: "ru-RU",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
