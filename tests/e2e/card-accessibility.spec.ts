import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";

const axeSource = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const CONTACT = "Александра Константиновна";
const code = randomUUID();
const { url, serviceKey } = getLocalSupabase();
assertLocal(url);
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
let ownerId = "";

test.beforeAll(async () => {
  const { data: owner } = await admin.auth.admin.createUser({
    email: `a11y-${randomUUID()}@meder.test`, password: randomUUID(), email_confirm: true,
  });
  ownerId = owner.user!.id;
  const { data: card } = await admin.from("cards").insert({
    owner_id: ownerId,
    public_code: code,
    person_name: "Гульмира Абдрахманова-Сулейменова",
    summary: "Почти не говорит, боится громких звуков.",
    do_list: ["Говорите тихо"],
    dont_list: ["Не хватайте за руки"],
    pin_hash: "x",
    seizure_timer_minutes: 5,
    communicator: ["pain", "drink", "yes", "no"],
    consent_at: new Date().toISOString(),
  }).select("id").single().throwOnError();
  await admin.from("contacts").insert({
    card_id: card!.id, name: CONTACT, relation: "бабушка", phone: "+77000000001", priority: 1,
  }).throwOnError();
});

test.afterAll(async () => {
  if (ownerId) await admin.auth.admin.deleteUser(ownerId);
});

async function violations(page: Page) {
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    const { axe } = window as unknown as { axe: { run: (root: object, options: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } };
    // nextjs-portal — панель разработчика, на сайте её нет.
    const result = await axe.run({ exclude: ["nextjs-portal"] }, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
    });
    return result.violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`);
  });
}

const focusedText = (page: Page) => page.evaluate(() =>
  document.activeElement === document.body ? "" : document.activeElement?.textContent ?? "");

test("имя контакта видно целиком на узком экране и при увеличении 200%", async ({ page, context, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const lang of ["ru", "kk", "en"]) {
    await context.addCookies([{ url: baseURL!, name: "meder_lang", value: lang }]);
    await page.goto(`/c/${code}`);
    const call = page.locator(".help-call");
    // 180×370 — телефон 360×740 при увеличении страницы до 200%.
    for (const [width, height, share] of [[320, 640, 0.45], [375, 667, 0.4], [180, 370, 0.35]]) {
      await page.setViewportSize({ width, height });
      await expect(call).toContainText(CONTACT);
      await expect(call).toBeInViewport({ ratio: 1 });
      const state = await page.evaluate(() => {
        const label = document.querySelector(".help-call span")!;
        const bar = document.querySelector(".help-actions")!.getBoundingClientRect().height;
        return {
          page: document.documentElement.scrollWidth,
          cut: label.scrollHeight - label.clientHeight > 3 && getComputedStyle(label).overflowY !== "visible",
          pinned: (bar || document.querySelector(".help-call")!.getBoundingClientRect().height) / innerHeight,
        };
      });
      expect(state.page).toBe(width);
      expect(state.cut).toBe(false);
      expect(state.pinned).toBeLessThanOrEqual(share);
    }
  }
});

test("карточка доступна с клавиатуры, а таймер приступа удерживает фокус", async ({ page }) => {
  await page.goto(`/c/${code}`);
  await expect(page.locator(".help-call")).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.setViewportSize({ width: 320, height: 640 });
  let steps = 0;
  for (; steps < 30; steps++) {
    await page.keyboard.press("Tab");
    const covered = await page.evaluate(() => {
      const element = document.activeElement!;
      if (element.closest(".help-actions")) return null;
      return element.getBoundingClientRect().bottom - document.querySelector(".help-actions")!.getBoundingClientRect().top;
    });
    if (covered === null) break;
    expect(covered, await focusedText(page)).toBeLessThanOrEqual(0);
  }
  expect(steps).toBeGreaterThan(8);
  expect(await focusedText(page)).toContain(CONTACT);

  const open = page.getByRole("button", { name: "Начался приступ — засечь время" });
  await open.click();
  const timer = page.getByRole("dialog", { name: "Приступ: засекаем время" });
  await expect(timer.getByRole("heading")).toBeFocused();
  expect(await violations(page)).toEqual([]);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => {
      const element = document.activeElement!;
      return element === document.body || Boolean(element.closest("dialog")) || element.tagName === "NEXTJS-PORTAL";
    })).toBe(true);
  }
  // Esc не должен терять идущий таймер, сколько бы раз его ни нажали.
  for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
  await expect(timer).toBeVisible();
  await timer.getByRole("button", { name: "Приступ закончился" }).click();
  await expect(page.getByRole("dialog").getByRole("heading")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(open).toBeFocused();
});

test("зависшая сеть не оставляет без ответа, фокус не теряется", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 43.2, longitude: 76.9 });
  await page.clock.install();
  await page.goto(`/c/${code}`);

  await page.route("**/location", () => {});
  const location = page.locator("button.location-action");
  await location.focus();
  await page.keyboard.press("Enter");
  await expect(location).toHaveText("Отправляем…");
  await expect(location).toBeFocused();
  await page.clock.fastForward(21_000);
  await expect(page.getByText("Не получилось отправить.")).toBeVisible();
  await expect(location).toBeFocused();
  await page.unroute("**/location");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Координаты сохранены в журнале")).toBeFocused();

  await page.route("**/medic", () => {});
  await page.getByRole("button", { name: "Я медик — ввести код" }).click();
  const pin = page.locator('input[name="pin"]');
  await expect(pin).toBeFocused();
  await pin.fill("1234");
  await page.keyboard.press("Enter");
  await expect(pin).toHaveAttribute("readonly", "");
  await expect(pin).toBeFocused();
  await page.clock.fastForward(21_000);
  await expect(page.getByText("Нет соединения. Попробуйте ещё раз.")).toBeVisible();
  await expect(pin).toBeFocused();
  expect(await violations(page)).toEqual([]);
});
