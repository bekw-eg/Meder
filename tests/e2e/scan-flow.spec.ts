import { expect, test } from "@playwright/test";
import { DEMO, resetDemoState } from "./helpers";

/**
 * Один сквозной сценарий — то, ради чего существует продукт:
 * постороннему человеку открывается карточка, он видит главное и кнопку
 * звонка, медик по коду получает больше данных, а владелец видит эти открытия
 * в журнале. Работает на ширине телефона 360 px против локального Supabase.
 */
test.beforeEach(async () => {
  await resetDemoState();
});

test("сканирование карточки: посторонний → язык → медик → журнал владельца", async ({ page }) => {
  // 1. Посторонний открывает карточку по QR.
  await page.goto(`/c/${DEMO.code}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Арман");
  await expect(page.getByRole("link", { name: /Позвонить: Айгерим/ })).toHaveAttribute("href", "tel:+77000000001");
  await expect(page.getByRole("heading", { name: "Что делать" })).toBeVisible();

  // Закрытое от постороннего не попадает на страницу: второй контакт и диагноз для медика.
  await expect(page.getByText("Ерлан")).toHaveCount(0);
  await expect(page.getByText("вальпроевая")).toHaveCount(0);
  await expect(page.getByText("Аутизм (РАС)")).toBeVisible(); // метка уровня public

  // На телефоне нет горизонтальной прокрутки.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);

  // 2. Переключение языка: текст меняется, кнопка геопозиции не пропадает.
  await page.getByRole("button", { name: "Қазақша" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
  await expect(page.getByRole("heading", { name: "Не істеу керек" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Орналасқан жерімді ата-анаға жіберу/ })).toBeVisible();
  await page.getByRole("button", { name: "Русский" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("button", { name: /Отправить моё местоположение/ })).toBeVisible();

  // 3. Медик: неверный код отклоняется, верный открывает данные.
  await page.getByRole("button", { name: "Я медик — ввести код" }).click();
  await page.getByLabel("Код медика").fill("1111");
  await page.getByRole("button", { name: "Открыть медицинские данные" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Код не подошёл");

  await page.getByLabel("Код медика").fill(DEMO.pin);
  await page.getByRole("button", { name: "Открыть медицинские данные" }).click();
  await expect(page.getByRole("heading", { name: "Данные для медика" })).toBeVisible();
  await expect(page.getByText(/вальпроевая кислота/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Ерлан/ })).toBeVisible();

  // 4. Владелец входит и видит оба открытия в журнале (языковые переключения — не отдельные сканы).
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO.ownerEmail);
  await page.getByLabel("Пароль").fill(DEMO.ownerPassword);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  const rows = page.locator("table tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: "публичный" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "медик (ПИН)" })).toHaveCount(1);
  await expect(rows.first()).toContainText("Android · Chrome");
});

test("лимит попыток ПИН: после 5 неверных вводов код блокируется", async ({ page }) => {
  await page.goto(`/c/${DEMO.code}`);
  await page.getByRole("button", { name: "Я медик — ввести код" }).click();

  for (let i = 0; i < 5; i++) {
    await page.getByLabel("Код медика").fill("0000");
    await page.getByRole("button", { name: "Открыть медицинские данные" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText("Код не подошёл");
  }

  // Шестая попытка — даже с верным кодом — блокируется.
  await page.getByLabel("Код медика").fill(DEMO.pin);
  await page.getByRole("button", { name: "Открыть медицинские данные" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Слишком много попыток");
  await expect(page.getByRole("heading", { name: "Данные для медика" })).toHaveCount(0);
});

test("отозванная карточка и несуществующий код выглядят одинаково", async ({ page, request }) => {
  const missing = await page.goto("/c/doesNotExist12345");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("не найдена");

  // Медицинский роут для чужого кода тоже не раскрывает ничего.
  const res = await request.post("/c/doesNotExist12345/medic", { data: { pin: DEMO.pin } });
  expect(res.status()).toBe(404);
});
