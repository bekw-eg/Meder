import { expect, test } from "@playwright/test";
import { DEMO, resetDemoState, telegramRequests } from "./helpers";

/**
 * Один сквозной сценарий — то, ради чего существует продукт:
 * постороннему человеку открывается карточка, он видит главное и кнопку
 * звонка, медик по коду получает больше данных, а владелец видит эти открытия
 * в журнале. Работает на ширине телефона 360 px против локального Supabase.
 */
test.beforeEach(async () => {
  await resetDemoState();
});

test.describe("без JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 740 } });

  test("публичная карточка показывает памятку и ссылки для звонка", async ({ page }) => {
    const response = await page.goto(`/c/${DEMO.code}`);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Арман");
    await expect(page.getByRole("heading", { name: "Что делать" })).toBeVisible();
    await expect(page.locator('a[href="tel:+77000000001"]')).toBeVisible();
    await expect(page.locator('a[href="tel:103"]')).toBeVisible();
    await expect(page.locator('a[href="tel:112"]')).toBeVisible();
  });
});

test("сканирование карточки: посторонний → язык → медик → журнал владельца", async ({ page, request }) => {
  await resetDemoState({ telegram: true });
  const offset = (await telegramRequests(request)).length;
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
  await page.getByTestId("language-toggle").click();
  await page.getByRole("button", { name: "Қазақша" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
  await expect(page.getByRole("heading", { name: "Не істеу керек" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Орналасқан жерді жіберу/ })).toBeVisible();
  await page.getByTestId("language-toggle").click();
  await page.getByRole("button", { name: "Русский" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("button", { name: /Отправить местоположение/ })).toBeVisible();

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
  await expect.poll(async () => (await telegramRequests(request)).slice(offset)).toEqual(expect.arrayContaining([
    { method: "sendMessage", status: 200, payload: expect.objectContaining({
      chat_id: DEMO.fakeChatId,
      text: expect.stringContaining("Арман"),
      disable_notification: true,
    }) },
    { method: "sendMessage", status: 200, payload: {
      chat_id: DEMO.fakeChatId,
      text: expect.stringContaining("ПИН-кодом медика"),
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    } },
  ]));

  // 4. Владелец входит и видит оба открытия в журнале (языковые переключения — не отдельные сканы).
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO.ownerEmail);
  await page.getByLabel("Пароль", { exact: true }).fill(DEMO.ownerPassword);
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

test("экстренный доступ: медик открывает данные без кода, владелец видит это в журнале", async ({ page, request }) => {
  await resetDemoState({ medicAccess: "break_glass" });

  await page.goto(`/c/${DEMO.code}`);
  await expect(page.getByText("вальпроевая")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Я медик — ввести код" })).toHaveCount(0);

  // Кнопка → предупреждение о срочном уведомлении → данные.
  await page.getByRole("button", { name: "Я медик — открыть медданные" }).click();
  await expect(page.getByRole("heading", { name: "Открыть медицинские данные?" })).toBeVisible();
  await expect(page.getByText(/срочное уведомление/)).toBeVisible();
  await page.getByRole("button", { name: "Да, открыть" }).click();
  await expect(page.getByRole("heading", { name: "Данные для медика" })).toBeVisible();
  await expect(page.getByText(/вальпроевая кислота/)).toBeVisible();

  // В этом режиме ПИН не работает, а без подтверждения данные не отдаются.
  const byPin = await request.post(`/c/${DEMO.code}/medic`, { data: { pin: DEMO.pin } });
  expect(byPin.status()).toBe(401);
  const noConfirm = await request.post(`/c/${DEMO.code}/emergency`, { data: {} });
  expect(noConfirm.status()).toBe(400);

  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO.ownerEmail);
  await page.getByLabel("Пароль", { exact: true }).fill(DEMO.ownerPassword);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator("table tbody tr").filter({ hasText: "экстренный доступ" })).toHaveCount(1);
});

test("экстренный доступ выключен в режиме ПИН", async ({ request }) => {
  const res = await request.post(`/c/${DEMO.code}/emergency`, { data: { confirm: true } });
  expect(res.status()).toBe(403);
});

test("ссылка, записанная через Web NFC, открывает карточку и отмечается в журнале", async ({ page, browser }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "NDEFReader", {
      value: class {
        async write(message: { records: unknown[] }) {
          document.documentElement.dataset.nfc = JSON.stringify(message.records);
        }
      },
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO.ownerEmail);
  await page.getByLabel("Пароль", { exact: true }).fill(DEMO.ownerPassword);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(`/dashboard/cards/${DEMO.cardId}/qr`);
  await page.getByRole("button", { name: "Записать на NFC-метку" }).click();
  await expect(page.getByText(/Готово: ссылка записана/)).toBeVisible();
  // На метку записывается отдельный код браслета, а не код QR.
  const url = new URL(`/c/${DEMO.braceletCode}?src=nfc`, page.url()).href;
  await expect(page.locator("html")).toHaveAttribute("data-nfc", JSON.stringify([{ recordType: "url", data: url }]));

  const guest = await browser.newPage({
    userAgent: "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  });
  try {
    await guest.goto(url);
    await expect(guest.getByRole("heading", { level: 1 })).toContainText("Арман");
    await page.goto("/dashboard");
    await expect(page.locator("table tbody tr").getByText("NFC", { exact: true })).toBeVisible();
  } finally {
    await guest.close();
  }
});

test("отмеченный потерянным браслет первые 30 минут ещё открывает карточку", async ({ page }) => {
  await resetDemoState({ bracelet: "pending" });
  await page.goto(`/c/${DEMO.braceletCode}?src=nfc`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Арман");
  await expect(page.locator('a[href="tel:+77000000001"]')).toBeVisible();
});

test("через 30 минут потерянный браслет — заглушка без данных, наклейка с QR работает", async ({ page, request }) => {
  await resetDemoState({ bracelet: "blocked" });
  const lostTitle = "Браслет потерян";

  const response = await page.goto(`/c/${DEMO.braceletCode}?src=nfc`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(lostTitle);
  await expect(page.getByText("Арман")).toHaveCount(0);
  await expect(page.locator('a[href="tel:+77000000001"]')).toHaveCount(0);
  await expect(page.locator('a[href="tel:103"]')).toBeVisible();

  // Метка, записанная до отдельного кода браслета: код QR с пометкой NFC.
  await page.goto(`/c/${DEMO.code}?src=nfc`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(lostTitle);

  // Наклейка с QR открывает карточку как обычно.
  await page.goto(`/c/${DEMO.code}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Арман");

  // Действия карточки по коду потерянного браслета недоступны.
  const medic = await request.post(`/c/${DEMO.braceletCode}/medic`, { data: { pin: DEMO.pin } });
  expect(medic.status()).toBe(404);

  // Браслет нашёлся — его код снова открывает карточку.
  await resetDemoState();
  await page.goto(`/c/${DEMO.braceletCode}?src=nfc`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Арман");
});

test("переход в Telegram на ноутбуке и настройка языка и звука", async ({ page, request, browser }) => {
  await resetDemoState({ telegram: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO.ownerEmail);
  await page.getByLabel("Пароль", { exact: true }).fill(DEMO.ownerPassword);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const telegram = page.getByRole("navigation").getByRole("link", { name: "Telegram", exact: true });
  await telegram.click();
  await expect(page).toHaveURL(/\/dashboard\/telegram$/);
  await expect(telegram).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Уведомления в Telegram" })).toBeVisible();

  await page.getByLabel("Язык уведомлений").selectOption("en");
  await page.getByLabel("Обычные открытия со звуком").check();
  await page.getByRole("button", { name: "Сохранить настройки" }).click();
  await expect(page.getByText("Настройки сохранены.")).toBeVisible();
  await page.getByTestId("language-toggle").click();
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Telegram notifications" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Notification language" })).toHaveValue("en");
  await page.setViewportSize({ width: 360, height: 740 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

  const offset = (await telegramRequests(request)).length;
  const guest = await browser.newPage({
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });
  try {
    await guest.goto(new URL(`/c/${DEMO.code}`, page.url()).href);
    await expect.poll(async () => (await telegramRequests(request)).slice(offset)).toEqual(expect.arrayContaining([
      { method: "sendMessage", status: 200, payload: {
        chat_id: DEMO.fakeChatId,
        text: expect.stringContaining("Someone opened the card"),
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      } },
    ]));
  } finally {
    await guest.close();
    await resetDemoState();
  }
});

test("без JavaScript видны и карточка, и экран отключённого QR с номерами помощи", async ({ browser }, info) => {
  const context = await browser.newContext({
    baseURL: info.project.use.baseURL, javaScriptEnabled: false, locale: "ru-RU",
    userAgent: info.project.use.userAgent, viewport: { width: 320, height: 740 },
  });
  const page = await context.newPage();
  const heading = page.getByRole("heading", { level: 1 });
  await resetDemoState({ active: false });
  try {
    for (const path of ["/c/doesNotExist12345", "/c/short", `/c/${DEMO.code}?src=qr`]) {
      expect((await page.goto(path))?.status()).toBe(404);
      await expect(heading).toContainText("не найдена");
      await expect(page.locator('a[href="tel:103"]')).toBeVisible();
      await expect(page.locator('a[href="tel:112"]')).toBeVisible();
    }
    // Владелец снова включил карточку: повтор открывает её с той же пометкой.
    await resetDemoState();
    await page.getByRole("link", { name: "Попробовать снова" }).click();
    await expect(page).toHaveURL(new RegExp(`/c/${DEMO.code}\\?src=qr$`));
    await expect(heading).toContainText("Арман");
    // Шрифты не должны отнимать канал у текста карточки.
    await expect(page.locator('link[rel="preload"][as="font"]')).toHaveCount(0);
  } finally {
    await context.close();
    await resetDemoState();
  }
});

test("отозванная карточка и несуществующий код выглядят одинаково", async ({ page, request }) => {
  const missingPath = "/c/doesNotExist12345";
  const missing = await page.goto(missingPath);
  expect(missing?.status()).toBe(404);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toContainText("не найдена");
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  const notFoundTitle = await heading.innerText();

  await resetDemoState({ active: false });
  try {
    const disabledPath = `/c/${DEMO.code}`;
    const disabled = await page.goto(disabledPath);
    expect(disabled?.status()).toBe(404);
    await expect(heading).toHaveText(notFoundTitle);
    await expect(page.locator('a[href="tel:103"]')).toBeVisible();

    for (const path of [missingPath, disabledPath]) {
      const res = await request.post(`${path}/medic`, { data: { pin: DEMO.pin } });
      expect(res.status()).toBe(404);
    }
  } finally {
    await resetDemoState();
  }
});
