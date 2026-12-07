import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";

const scenarios = [
  { template: "Аутизм (РАС)", name: "Профиль общения" },
  { template: "Эпилепсия", name: "Профиль с таймером" },
  { template: "Диабет 1 типа", name: "Профиль при диабете" },
  { template: "Тяжёлая аллергия", name: "Профиль при аллергии" },
];

async function expectEmergencyActions(guest: Page) {
  await expect(guest.getByRole("heading", { name: "Что делать", exact: true })).toBeVisible();
  await expect(guest.locator('a[href="tel:103"]')).toBeVisible();
  await expect(guest.locator('a[href="tel:112"]')).toBeVisible();
}

test("карточки владельца открываются по QR для разных сценариев", async ({ page, browser }, testInfo) => {
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = "assist-" + randomUUID() + "@meder.test";
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error("Не удалось создать тестового владельца: " + error?.message);
  const ownerId = data.user.id;
  const { locale, viewport, userAgent } = testInfo.project.use;

  const guestContext = await browser.newContext({ locale, viewport, userAgent });
  try {
    const guest = await guestContext.newPage();
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Пароль", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    for (const [index, scenario] of scenarios.entries()) {
      await page.goto("/dashboard/cards/new");
      await page.getByRole("button", { name: scenario.template, exact: true }).click();
      await page.getByLabel("Имя человека", { exact: true }).fill(scenario.name);
      const contacts = page.getByRole("region", { name: "Кому звонить" });
      await contacts.getByLabel("Имя", { exact: true }).fill("Тестовый контакт");
      await contacts.getByLabel("Телефон").fill("+7 700 000 00 00");
      await page.locator('input[name="consent"]').check();
      // Telegram у нового владельца не подключён — по умолчанию режим «по ПИН-коду».
      await page.getByLabel("ПИН (4–8 цифр)").fill("2468");

      if (index === 0) {
        const pictures = page.getByRole("group", { name: "Картинки для общения" });
        for (const picture of await pictures.getByRole("checkbox").all()) {
          await picture.uncheck();
        }
        await pictures.getByRole("checkbox", { name: "Слишком шумно", exact: true }).check();
        await pictures.getByRole("checkbox", { name: "Хочу выйти", exact: true }).check();
      }

      await page.getByRole("button", { name: "Создать карточку", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/cards\/[^/]+\/qr\?done=created$/);
      const qrLink = page.getByRole("region", { name: "Ссылка в коде" }).locator("p");
      const cardUrl = new URL((await qrLink.innerText()).trim());
      assertLocal(cardUrl.origin);
      expect(cardUrl.pathname).toMatch(/^\/c\/[A-Za-z0-9_-]+$/);

      await guest.goto(cardUrl.href);
      await expect(guest.getByRole("heading", { level: 1, name: scenario.name })).toBeVisible();
      await expectEmergencyActions(guest);
      await expect(guest.getByRole("link", { name: "Связаться с близкими" })).toBeVisible();
      await expect(guest.getByRole("heading", { name: "Важно знать" })).toBeVisible();

      if (index === 0) {
        const assist = guest.getByRole("button", { name: "Помочь с общением" });
        await assist.click();
        const editor = guest.getByRole("dialog", { name: "Покажите, что нужно" });
        await expect(editor.locator('button[aria-pressed="false"]')).toHaveText(["Слишком шумно", "Хочу выйти"]);
        await editor.getByRole("button", { name: "Слишком шумно", exact: true }).click();
        await editor.getByRole("button", { name: "Хочу выйти", exact: true }).click();
        await editor.getByRole("button", { name: "Показать", exact: true }).click();
        await expect(guest.getByRole("dialog", { name: "Картинки для собеседника" }).getByRole("listitem"))
          .toHaveText(["Слишком шумно", "Хочу выйти"]);
        await guest.keyboard.press("Escape");
        await guest.keyboard.press("Escape");
        await expect(assist).toBeFocused();

        await page.goto("/dashboard");
        const card = page.getByRole("listitem").filter({
          has: page.getByRole("heading", { name: scenario.name, exact: true }),
        });
        await card.getByRole("button", { name: "Пропал…" }).click();
        await card.getByRole("button", { name: "Да, человек пропал" }).click();
        await expect(card.getByText(/Режим «Пропал» включён/)).toBeVisible();
        await guest.reload();
        await expect(guest.getByRole("heading", { name: "Этого человека ищут близкие" })).toBeVisible();
        await expectEmergencyActions(guest);
        await expect(assist).toBeVisible();
      } else {
        await expect(guest.getByRole("button", { name: "Помочь с общением" })).toHaveCount(0);
      }

      if (scenario.template === "Эпилепсия") {
        await expect(guest.getByRole("button", { name: "Начался приступ — засечь время" })).toBeVisible();
      }
    }
  } finally {
    await guestContext.close();
    const { error: cleanupError } = await admin.auth.admin.deleteUser(ownerId);
    if (cleanupError) throw new Error("Не удалось удалить тестового владельца: " + cleanupError.message);
  }
});
