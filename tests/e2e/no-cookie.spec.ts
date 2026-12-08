import { expect, test } from "@playwright/test";
import { DEMO, resetDemoState } from "./helpers";

/**
 * Встроенные браузеры мессенджеров и приватные режимы могут не сохранить
 * cookie meder_scan. Тогда сервер не примет геопозицию (403 scan_required),
 * а кнопка должна объяснить, что делать, а не показывать общую ошибку.
 */
test.beforeEach(async () => {
  await resetDemoState();
});

test("без cookie открытия кнопка геопозиции просит открыть ссылку в обычном браузере", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 43.2389, longitude: 76.8897 });

  await page.goto(`/c/${DEMO.code}`);
  const button = page.getByRole("button", { name: /Отправить моё местоположение/ });
  await expect(button).toBeVisible();

  // Браузер «потерял» cookie: как встроенный браузер, который её не хранит.
  await context.clearCookies();
  const response = page.waitForResponse((r) => r.url().endsWith(`/c/${DEMO.code}/location`));
  await button.click();
  expect((await response).status()).toBe(403);

  await expect(page.getByText(/Не удалось подтвердить открытие карточки/)).toBeVisible();
  await expect(page.getByText(/откройте ссылку в обычном браузере/)).toBeVisible();
  await expect(page.getByText("Не получилось отправить.", { exact: false })).toHaveCount(0);
});
