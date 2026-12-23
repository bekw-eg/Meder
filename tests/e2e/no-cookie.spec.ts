import { expect, test } from "@playwright/test";
import { DEMO, resetDemoState, telegramRequests } from "./helpers";

/**
 * Встроенные браузеры мессенджеров и приватные режимы могут не сохранить
 * cookie meder_scan. Действительный токен из карточки заменяет cookie для
 * отправки геопозиции.
 */
test.beforeEach(async () => {
  await resetDemoState({ telegram: true });
});

test("при отключённых в браузере cookie кнопка геопозиции не отказывает заранее", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 43.2389, longitude: 76.8897 });
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "cookieEnabled", { get: () => false });
  });
  await page.goto(`/c/${DEMO.code}`);
  await context.clearCookies();
  const response = page.waitForResponse((r) => r.url().endsWith(`/c/${DEMO.code}/location`));
  await page.getByRole("button", { name: /Отправить местоположение/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.getByText("Местоположение отправлено", { exact: true })).toBeVisible();
});

test("геопозиция уходит в Telegram без cookie открытия", async ({ page, context, request }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 43.2389, longitude: 76.8897 });
  const offset = (await telegramRequests(request)).length;

  const cardResponse = await page.goto(`/c/${DEMO.code}`);
  const scriptPolicy = cardResponse?.headers()["content-security-policy"]?.split(";").find((rule) => rule.includes("script-src"));
  const nonce = scriptPolicy?.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(scriptPolicy).not.toContain("unsafe-inline");
  expect(await page.locator("script[nonce]").first().evaluate((script: HTMLScriptElement) => script.nonce)).toBe(nonce);
  const button = page.getByRole("button", { name: /Отправить местоположение/ });
  await expect(button).toBeVisible();

  // Браузер «потерял» cookie: как встроенный браузер, который её не хранит.
  await context.clearCookies();
  const response = page.waitForResponse((r) => r.url().endsWith(`/c/${DEMO.code}/location`));
  await button.click();
  expect((await response).status()).toBe(200);
  expect(await (await response).json()).toEqual({ delivery: "delivered" });
  expect((await telegramRequests(request)).slice(offset)).toContainEqual({
    method: "sendLocation",
    status: 200,
    payload: { chat_id: DEMO.fakeChatId, latitude: 43.2389, longitude: 76.8897 },
  });
});
