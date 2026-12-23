import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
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
      await page.getByTestId("card-section-3").click();
      await page.getByTestId("card-section-5").click();
      const contacts = page.getByRole("region", { name: "Кому звонить" });
      await contacts.getByLabel("Имя", { exact: true }).fill("Тестовый контакт");
      await contacts.getByLabel("Телефон").fill("+7 700 000 00 00");
      await page.locator('input[name="consent"]').check();
      // Telegram у нового владельца не подключён — по умолчанию режим «по ПИН-коду».
      await page.getByLabel("ПИН (6–8 цифр)").fill("246813");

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
        await expect(editor.getByRole("switch", { name: /Meder Voice/ })).toBeChecked();
        await editor.getByRole("combobox", { name: "Язык озвучки" }).selectOption("kk");
        await expect(editor.locator('button[aria-pressed="false"]')).toHaveText(["Слишком шумно", "Хочу выйти"]);
        await editor.getByRole("button", { name: "Слишком шумно", exact: true }).click();
        await editor.getByRole("button", { name: "Стоп", exact: true }).click();
        await editor.getByRole("combobox", { name: "Язык озвучки" }).selectOption("ru");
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
        await guest.getByRole("button", { name: "Начался приступ — засечь время" }).click();
        const timer = guest.getByRole("dialog");
        const call = timer.getByRole("link", { name: "Позвонить 103" });
        await expect(call).toBeVisible();
        await expect(call).toHaveAttribute("href", "tel:103");
      }
    }
  } finally {
    await guestContext.close();
    const { error: cleanupError } = await admin.auth.admin.deleteUser(ownerId);
    if (cleanupError) throw new Error("Не удалось удалить тестового владельца: " + cleanupError.message);
  }
});

test("устаревшая вкладка не затирает карточку, а замена и удаление очищают фото", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `edit-${randomUUID()}@meder.test`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error("Не удалось создать тестового владельца: " + error?.message);
  const ownerId = data.user.id;
  const storage = admin.storage.from("card-photos");
  const orphan = `${ownerId}/archive/orphan.png`;
  let photoPath: string | null = null;

  try {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Пароль", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const png = await sharp({ create: { width: 24, height: 24, channels: 3, background: "red" } }).png().toBuffer();
    const { error: uploadError } = await storage.upload(orphan, png, { contentType: "image/png" });
    expect(uploadError).toBeNull();

    await page.goto("/dashboard/cards/new");
    await page.getByRole("button", { name: "Эпилепсия", exact: true }).click();
    await page.getByLabel("Имя человека", { exact: true }).fill("Первая версия");
    await page.getByTestId("card-section-3").click();
    await page.getByTestId("card-section-5").click();
    const contacts = page.getByRole("region", { name: "Кому звонить" });
    await contacts.getByLabel("Имя", { exact: true }).fill("Тестовый контакт");
    await contacts.getByLabel("Телефон").fill("+7 700 000 00 00");
    await page.getByLabel("ПИН (6–8 цифр)").fill("246813");
    await page.locator('input[type="file"]').setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: png });
    await page.locator('input[name="consent"]').check();
    await page.getByRole("button", { name: "Создать карточку", exact: true }).click();
    await expect(page).toHaveURL(/\/qr\?done=created$/);
    const qr = new URL((await page.getByRole("region", { name: "Ссылка в коде" }).locator("p").innerText()).trim());
    assertLocal(qr.origin);

    const editUrl = new URL(page.url()).pathname.replace(/\/qr$/, "/edit");
    const cardId = editUrl.split("/").at(-2)!;
    const { data: card, error: cardError } = await admin.from("cards").select("photo_path").eq("id", cardId).single();
    expect(cardError).toBeNull();
    photoPath = card?.photo_path ?? null;
    expect(photoPath).toBeTruthy();

    const staleTab = await context.newPage();
    await Promise.all([page.goto(editUrl), staleTab.goto(editUrl)]);
    await page.getByLabel("Имя человека", { exact: true }).fill("Сохранённая версия");
    const blue = await sharp({ create: { width: 24, height: 24, channels: 3, background: "blue" } }).png().toBuffer();
    await page.locator('input[type="file"]').setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: blue });
    await page.getByTestId("card-section-5").click();
    await page.locator('input[name="consent"]').check();
    await page.getByRole("button", { name: "Сохранить изменения" }).click();
    await expect(page).toHaveURL(/\?saved=updated$/);

    const files = async () => (await storage.list(ownerId)).data!.filter((item) => item.id).map((item) => `${ownerId}/${item.name}`);
    const { data: replaced } = await admin.from("cards").select("photo_path").eq("id", cardId).single();
    expect(replaced!.photo_path).not.toBe(photoPath);
    expect(await files()).toEqual([replaced!.photo_path]);

    await staleTab.getByLabel("Имя человека", { exact: true }).fill("Устаревшая версия");
    await staleTab.getByTestId("card-section-5").click();
    await staleTab.locator('input[name="consent"]').check();
    await staleTab.getByRole("button", { name: "Сохранить изменения" }).click();
    await expect(staleTab.getByRole("alert").filter({ hasText: "Карточку уже изменили" })).toBeVisible();
    await staleTab.reload();
    await expect(staleTab.getByLabel("Имя человека", { exact: true })).toHaveValue("Сохранённая версия");

    // Удаление карточки стирает только её файл.
    const second = `${ownerId}/${randomUUID()}.png`;
    expect((await storage.upload(second, png, { contentType: "image/png" })).error).toBeNull();
    const { data: extra } = await admin.from("cards").insert({
      owner_id: ownerId, person_name: "Вторая", public_code: randomUUID(), consent_at: new Date().toISOString(), photo_path: second,
    }).select("id").single().throwOnError();
    await page.goto(`/dashboard/cards/${extra!.id}/edit`);
    await page.getByRole("button", { name: "Удалить карточку…" }).click();
    await page.getByRole("button", { name: "Да, удалить", exact: true }).click();
    await expect(page).toHaveURL(/deleted=1$/);
    expect(await files()).toEqual([replaced!.photo_path]);

    await page.goto("/dashboard/account");
    await page.getByLabel("Введите слово УДАЛИТЬ").fill("УДАЛИТЬ");
    await page.getByRole("button", { name: "Удалить навсегда" }).click();
    await expect(page).toHaveURL(/\?account=deleted$/);
    expect((await page.request.get(qr.href)).status()).toBe(404);
    const { data: remaining, error: listError } = await storage.list(ownerId);
    expect(listError).toBeNull();
    expect(remaining).toEqual([]);
  } finally {
    await storage.remove(photoPath ? [orphan, photoPath] : [orphan]);
    await admin.auth.admin.deleteUser(ownerId);
  }
});
