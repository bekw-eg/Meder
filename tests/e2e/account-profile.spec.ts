import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";

test("владелец редактирует имя и меняет пароль только после проверки текущего", async ({ page }) => {
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `profile-${randomUUID()}@meder.test`;
  const oldPassword = randomUUID();
  const newPassword = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password: oldPassword, email_confirm: true });
  if (error || !data.user) throw new Error("Could not create local test owner");

  try {
    await page.goto("/login");
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill(oldPassword);
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/dashboard/account");

    await page.getByLabel("Имя", { exact: true }).fill("Новый профиль");
    await page.getByRole("button", { name: "Сохранить имя" }).click();
    await expect(page.getByRole("heading", { name: "Новый профиль" })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Имя", { exact: true })).toHaveValue("Новый профиль");

    await page.getByText("Сменить пароль", { exact: true }).click();
    const current = page.getByLabel("Текущий пароль", { exact: true });
    const setPassword = async (password: string) => {
      await current.fill(password);
      await page.getByLabel("Новый пароль", { exact: true }).fill(newPassword);
      await page.getByLabel("Повторите пароль", { exact: true }).fill(newPassword);
      await page.getByRole("button", { name: "Сохранить пароль", exact: true }).click();
    };

    await setPassword("incorrect-password");
    await expect(page.getByText("Текущий пароль неверный.", { exact: true })).toBeVisible();
    await setPassword(oldPassword);
    await expect(page.getByText("Пароль изменён.", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Новый профиль" })).toBeVisible();

    await page.context().clearCookies();
    await page.goto("/login");
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill(newPassword);
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  } finally {
    await admin.auth.admin.deleteUser(data.user.id);
  }
});
