import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";

const { url, serviceKey } = getLocalSupabase();
assertLocal(url);
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

test("новичок проходит путь от регистрации до завершённой проверки", async ({ page, context, browser }) => {
  test.setTimeout(150_000);
  const email = `newcomer-${randomUUID()}@meder.test`;
  let ownerId: string | undefined;
  try {
    await page.goto("/login?mode=signup");
    await page.locator("#signup-email").fill(email);
    await page.locator("#signup-password").fill(randomUUID());
    await page.getByRole("button", { name: "Создать аккаунт" }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
    const { data: profile } = await admin.auth.admin.listUsers({ perPage: 1000 });
    ownerId = profile.users.find(user => user.email === email)?.id;

    await expect(page.getByText("Проверьте её с другого телефона")).toBeVisible();
    await page.getByRole("link", { name: "Создать первую карточку" }).click();
    const save = page.getByRole("button", { name: "Создать карточку", exact: true });
    const name = page.getByLabel("Имя человека", { exact: true });
    await name.fill("Синтетика");
    await save.click();
    // Все ошибки сразу, включая ПИН.
    await expect(page.getByText("Без согласия карточку сохранить нельзя")).toBeVisible();
    await expect(page.getByText(/^Для режима «Только по ПИН-коду»/)).toBeVisible();
    await expect(page.getByText(/^Укажите номер телефона/)).toBeVisible();

    await page.locator('[name="summary"]').fill("Я почти не говорю. Позвоните маме.");
    const contacts = page.getByRole("region", { name: "Кому звонить", exact: true });
    await contacts.getByLabel("Имя", { exact: true }).fill("Мама");
    const phone = contacts.getByLabel("Телефон");
    // «+7» уже подставлено, а номер набирают вместе с кодом страны.
    await phone.click();
    await expect(phone).toHaveValue("+7");
    await phone.pressSequentially("77000000001");
    await phone.blur();
    await expect(contacts.getByText("В номере +7 должно быть 11 цифр")).toBeVisible();
    await phone.fill("+7 700 000 00 01");
    await expect(phone).toHaveValue("+7 (700) 000-00-01");
    await page.locator('[name="pin"]').fill("246813");
    await page.locator('[name="consent"]').check();

    // Обрыв связи и закончившийся сеанс не стирают заполненную форму.
    await context.setOffline(true);
    await save.click();
    await expect(page.getByText(/^Не удалось связаться с сервером/)).toBeVisible();
    await context.setOffline(false);
    const cookies = await context.cookies();
    await context.clearCookies({ name: /^sb-/ });
    await save.click();
    await expect(page.getByText(/^Сеанс закончился/)).toBeVisible();
    await expect(name).toHaveValue("Синтетика");
    await context.addCookies(cookies);
    await save.click();

    await expect(page).toHaveURL(/done=created$/, { timeout: 20_000 });
    const { data: cards } = await admin.from("cards").select("id,public_code,contacts(phone)").eq("owner_id", ownerId!);
    expect(cards).toHaveLength(1);
    expect(cards![0].contacts).toEqual([{ phone: "+7 (700) 000-00-01" }]);

    await page.getByRole("status").getByRole("link", { name: "Проверить карточку" }).click();
    const popup = context.waitForEvent("page");
    await page.getByRole("link", { name: "Как видят по QR" }).click();
    await (await popup).close();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Перейти к проверке QR" }).click();
    await expect(page.getByRole("img", { name: "QR основной наклейки" })).toBeVisible();

    const finder = await browser.newContext({ userAgent: await page.evaluate(() => navigator.userAgent) });
    const found = await finder.newPage();
    await found.goto(`/c/${cards![0].public_code}`);
    await expect(found.locator('a[href^="tel:+77000000001"]').first()).toBeVisible();
    await finder.close();
    await expect(async () => {
      await page.getByRole("button", { name: "Проверить открытие" }).click();
      await expect(page.getByText("Новое открытие по QR")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    for (const box of await page.getByRole("checkbox").all()) await box.check();
    await page.getByRole("button", { name: "Перейти к уведомлениям" }).click();

    // Подключение Telegram: страница замечает его сама и возвращает к проверке.
    await page.getByRole("link", { name: "Подключить Telegram" }).click();
    await page.getByRole("button", { name: "Получить ссылку", exact: true }).click();
    await page.getByRole("button", { name: "Проверить подключение" }).click();
    await expect(page.getByText(/^Подключения пока нет/)).toBeVisible();
    const chat = 880_000_000 + Math.floor(Math.random() * 1_000_000);
    await admin.from("profiles").update({ telegram_chat_id: chat }).eq("id", ownerId!).throwOnError();
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByRole("heading", { name: "Telegram подключён" })).toBeVisible();
    await page.getByRole("link", { name: "Вернуться к проверке карточки" }).click();
    await expect(page).toHaveURL(/\/check$/);
    await page.getByRole("button", { name: "Отправить тестовое сообщение" }).click();
    await page.getByRole("button", { name: "Да, сообщение пришло" }).click();
    await expect(page.getByRole("heading", { name: "Проверка пройдена" })).toBeVisible();

    await page.goto("/dashboard");
    await expect(page.locator(".card-readiness")).toContainText("Проверка пройдена");
    await expect(page.getByRole("link", { name: /Meder ID/ })).toContainText("Работают: 2 из 2");
  } finally {
    await context.setOffline(false);
    if (ownerId) await admin.auth.admin.deleteUser(ownerId);
  }
});

test("неподтверждённая почта: письмо можно отправить ещё раз со страницы входа", async ({ page }) => {
  const email = `unconfirmed-${randomUUID()}@meder.test`;
  const password = randomUUID();
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: false });
  try {
    await page.goto("/login");
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill(password);
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await page.getByRole("button", { name: "Отправить письмо ещё раз" }).click();
    await expect(page.getByText("Если адрес ожидает подтверждения, мы отправили новое письмо.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Отправить снова через/ })).toBeDisabled();
  } finally {
    await admin.auth.admin.deleteUser(data.user!.id);
  }
});
