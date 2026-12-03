import { expect, test, type Page } from "@playwright/test";
import { COMMUNICATOR_ITEMS } from "../../src/lib/communicator";

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => window.innerWidth)).toBe(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
}

test("демо в режиме «Пропал»: быстрые действия и возврат фокуса после показа", async ({ page }) => {
  await page.goto("/demo?missing=1");
  await expect(page.getByRole("heading", { name: "Этого человека ищут близкие" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Что делать", exact: true })).toBeVisible();
  await expect(page.locator('a[href="tel:103"]')).toBeVisible();
  await expect(page.locator('a[href="tel:112"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole("link", { name: "Связаться с близкими" }).click();
  await expect(page).toHaveURL(/#card-contacts$/);
  await page.getByRole("button", { name: /Позвонить.*Айгерим/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /демо|пример/i })).toBeVisible();

  const opener = page.getByRole("button", { name: "Помочь с общением" });
  await opener.focus();
  await page.keyboard.press("Enter");

  const editor = page.getByRole("dialog", { name: "Покажите, что нужно" });
  await expect(editor).toBeVisible();
  await expect(editor.getByText(/я почти не говорю/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await editor.getByRole("button", { name: "Хочу выйти", exact: true }).click();
  await editor.getByRole("button", { name: "Слишком шумно", exact: true }).click();
  const show = editor.getByRole("button", { name: "Показать", exact: true });
  await show.focus();
  await page.keyboard.press("Enter");

  const presentation = page.getByRole("dialog", { name: "Картинки для собеседника" });
  await expect(presentation.getByRole("listitem")).toHaveText(["Хочу выйти", "Слишком шумно"]);
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Escape");
  await expect(show).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();

  const secondOpener = page.getByRole("button", { name: "Картинки для общения" });
  await secondOpener.click();
  await expect(editor.getByRole("button", { name: "Хочу выйти", exact: true })).toHaveAttribute("aria-pressed", "true");
  await editor.getByRole("button", { name: "Закрыть" }).click();
  await expect(secondOpener).toBeFocused();
});

test("гость может открыть весь набор напрямую и исправить выбор", async ({ page }) => {
  const response = await page.goto("/communicator");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("main").locator('button[aria-pressed="false"]')).toHaveCount(COMMUNICATOR_ITEMS.length);
  await expectNoHorizontalOverflow(page);

  const show = page.getByRole("button", { name: "Показать", exact: true });
  await expect(show).toBeDisabled();
  await page.getByRole("button", { name: "Слишком шумно", exact: true }).click();
  await page.getByRole("button", { name: "Хочу выйти", exact: true }).click();
  const selected = page.getByRole("list", { name: "Выбранные картинки" });
  await expect(selected.getByRole("button").nth(0)).toHaveAccessibleName("Убрать: Слишком шумно");
  await expect(selected.getByRole("button").nth(1)).toHaveAccessibleName("Убрать: Хочу выйти");
  await selected.getByRole("button", { name: "Убрать: Слишком шумно" }).click();
  await expect(selected.getByRole("button")).toHaveAccessibleName("Убрать: Хочу выйти");

  await show.click();
  await expect(page.getByRole("dialog").getByRole("listitem")).toHaveText(["Хочу выйти"]);
  await page.getByRole("button", { name: "Назад к картинкам" }).click();
  await expect(show).toBeFocused();
  await page.getByRole("button", { name: "Очистить всё" }).click();
  await expect(show).toBeDisabled();

  await page.goto("/");
  await page.getByRole("link", { name: "Открыть коммуникатор" }).click();
  await expect(page).toHaveURL(/\/communicator$/);
});
