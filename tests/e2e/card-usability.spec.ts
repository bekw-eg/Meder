import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";
import { hashPin } from "../../src/lib/pin";

test("готовность карточки и защита правок до и после сохранения", async ({ page }) => {
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `usability-${randomUUID()}@meder.test`;
  const password = randomUUID();
  const { data: owner, error: userError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (userError || !owner.user) throw new Error("Could not create local test owner");
  try {
    const { data: card, error } = await admin.from("cards").insert({
      owner_id: owner.user.id,
      public_code: randomUUID(),
      person_name: "Тест готовности",
      summary: "Позвоните близким.",
      consent_at: new Date().toISOString(),
      pin_hash: await hashPin("246813"),
    }).select("id").single();
    if (error || !card) throw new Error("Could not create local test card");
    await page.goto("/login");
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill(password);
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const readiness = page.locator(".card-readiness");
    await readiness.click();
    await expect(page.getByText("QR активен")).toBeVisible();
    await expect(page.getByText("Позвоните близким.")).toBeVisible();
    await page.getByRole("link", { name: /Укажите верный номер/ }).click();
    await expect(page.locator("#card-part-3")).toHaveAttribute("open", "");
    const name = page.getByLabel("Имя человека", { exact: true });
    await name.fill("Несохранённое имя");
    let prompted = false;
    page.once("dialog", async dialog => {
      prompted = true;
      await dialog.dismiss();
    });
    await page.getByRole("link", { name: "← Мои карточки", exact: true }).click();
    expect(prompted).toBe(true);
    await expect(name).toHaveValue("Несохранённое имя");
    await name.fill("Тест готовности");
    let unexpectedDialog = false;
    page.on("dialog", async dialog => {
      unexpectedDialog = true;
      await dialog.dismiss();
    });
    await page.getByRole("link", { name: "← Мои карточки", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    expect(unexpectedDialog).toBe(false);
    await page.getByRole("link", { name: "Изменить", exact: true }).click();
    await name.fill("Сохранённое имя");
    await page.getByTestId("card-section-3").click();
    const contacts = page.getByRole("region", { name: "Кому звонить", exact: true });
    await contacts.getByLabel("Имя", { exact: true }).fill("Близкий");
    await contacts.getByLabel("Телефон").fill("+7 700 000 00 01");
    await page.getByTestId("card-section-5").click();
    await page.locator('input[name="consent"]').check();
    await page.getByRole("button", { name: "Сохранить изменения", exact: true }).click();
    await expect(page).toHaveURL(/saved=updated/);
    await page.getByRole("link", { name: "← Мои карточки", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await readiness.click();
    await expect(page.getByRole("link", { name: /Основной номер.*Близкий/ })).toBeVisible();
    expect(unexpectedDialog).toBe(false);
  } finally {
    await admin.auth.admin.deleteUser(owner.user.id);
  }
});
