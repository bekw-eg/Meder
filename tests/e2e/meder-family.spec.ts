import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";
import { telegramRequests } from "./helpers";

test("Meder Family: приглашение, смена, совместное редактирование и отзыв", async ({ page, browser, request }, info) => {
  test.setTimeout(180000);
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const password = randomUUID();
  const create = async () => {
    const email = randomUUID().slice(0, 8) + "@meder.test";
    const { data } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    return { email, id: data.user!.id };
  };
  const [owner, member] = await Promise.all([create(), create()]);
  const { viewport, userAgent, locale, baseURL } = info.project.use;
  const guest = await browser.newPage({ viewport, userAgent, locale, baseURL });
  const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
  async function login(p: Page, email: string) {
    await p.goto("/login");
    await p.locator("#signin-email").fill(email);
    await p.locator("#signin-password").fill(password);
    await button(p, "Войти").click();
    await expect(p).toHaveURL("/dashboard", { timeout: 30000 });
  }
  const fits = async (p: Page) => expect(await p.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const shot = async (p: Page, name: string, width: number, height: number) => {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await p.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });
    await p.setViewportSize(viewport!);
  };
  try {
    const code = randomUUID();
    const { data: card } = await db.from("cards").insert({
      owner_id: owner.id, public_code: code, person_name: "Айлин", summary: "Мне спокойнее в тихом месте.",
      do_list: ["Говорите тихо", "Дайте время ответить"], dont_list: ["Не берите за руку"],
      communicator: ["yes", "no", "help"], medications: "Private-Medicine", consent_at: new Date().toISOString(),
    }).select("id,bracelet_code").single().throwOnError();
    const id = card!.id;
    await db.from("contacts").insert([
      { card_id: id, name: "Алия", relation: "Мама", phone: "+77770000001", priority: 0 },
      { card_id: id, name: "Private-Contact", relation: "", phone: "+77770000002", priority: 1 },
    ]).throwOnError();
    await db.from("medical_flags").insert([
      { card_id: id, type: "allergy", note: "Орехи", visible_level: "public", position: 0 },
      { card_id: id, type: "other", note: "Private-Flag", visible_level: "medic", position: 1 },
    ]).throwOnError();

    const chat = 970100321;
    await db.from("profiles").update({ telegram_chat_id: chat }).eq("id", owner.id).throwOnError();
    await db.from("telegram_recipients").insert({ owner_id: owner.id, chat_id: chat + 1, label: "Друг" }).throwOnError();
    await login(page, owner.email);
    await page.getByRole("link", { name: /Meder Family/ }).click();
    await expect(button(page, "Пригласить")).toBeVisible({ timeout: 20000 });
    await fits(page);
    await page.locator("#check-interval").selectOption("30");
    await page.getByLabel("Также напомнить мне в Telegram").check();
    await button(page, "Сохранить напоминание").click();
    await expect(page.getByText("Напоминание настроено.")).toBeVisible();
    await button(page, "Пригласить").click();
    await page.getByLabel("Имя для вас").fill("Дана");
    await page.getByLabel("Почта получателя").fill(member.email);
    await page.getByRole("radio", { name: "Няня" }).check();
    await expect(page.getByLabel("Длительность смены")).toHaveValue("8");
    await fits(page);
    await shot(page, "invite", 1140, 1020);
    await button(page, "Создать приглашение").click();
    await expect(button(page, "Скопировать приглашение")).toBeVisible();
    await fits(page);
    const { data: pending } = await db.from("family_members").select("id").eq("card_id", id).single().throwOnError();
    const href = "/dashboard/family/" + pending!.id;
    const other = await page.context().newPage();
    await other.goto(href);
    await expect(other.getByText(/Доступа нет/)).toBeVisible();
    await expect(other.getByText("Айлин")).toHaveCount(0);
    await other.close();

    await login(guest, member.email);
    await expect(guest.getByText("Приглашение в семью")).toBeVisible();
    await expect(guest.getByText("Айлин")).toHaveCount(0);
    await button(guest, "Принять").click();
    await expect(guest).toHaveURL(href, { timeout: 20000 });
    await expect(guest.getByRole("timer")).toBeVisible();
    await expect(guest.getByText("Орехи", { exact: false })).toBeVisible();
    await expect(guest.locator("a[href^='tel:']")).toHaveCount(1);
    await expect(guest.getByRole("link", { name: "Изменить карточку" })).toHaveCount(0);
    await fits(guest);
    await shot(guest, "shift", 390, 1080);
    const response = await guest.goto(href + "?edit=1");
    const html = await response!.text();
    for (const secret of ["Private-Medicine", "Private-Contact", "Private-Flag", code, card!.bracelet_code]) {
      expect(html.includes(secret), secret).toBe(false);
    }
    await button(guest, "Картинки для общения").click();
    await expect(guest.getByRole("dialog")).toBeVisible();
    await guest.keyboard.press("Escape");

    await page.reload();
    await button(page, "Изменить права").click();
    await page.getByRole("radio", { name: "Второй родитель" }).check();
    await button(page, "Сохранить права").click();
    await expect(page.getByText("Права изменены.")).toBeVisible();
    const { data: savedFlags } = await db.from("medical_flags").select("note,visible_level").eq("card_id", id).order("position").throwOnError();
    expect(new Set(savedFlags!.map(f => f.visible_level))).toEqual(new Set(["public", "medic"]));
    await guest.goto(href);
    await guest.getByRole("link", { name: "Изменить карточку" }).click();
    await expect(guest.locator("input[name=pin]")).toHaveCount(0);
    await expect(guest.locator("input[type=file]")).toHaveCount(0);
    await expect(guest.locator("[name=medications]")).toHaveValue("Private-Medicine");
    await guest.locator("textarea[name=summary]").fill("Говорите со мной по очереди.");

    // Обрыв сети не стирает правки: данные скрыты, пока доступ не подтверждён, затем возвращаются.
    const summary = guest.locator("textarea[name=summary]");
    await guest.context().setOffline(true);
    await guest.evaluate(() => window.dispatchEvent(new Event("focus")));
    await guest.waitForTimeout(1500);
    await expect(summary).toHaveValue("Говорите со мной по очереди.");
    await guest.evaluate(() => {
      const now = performance.now.bind(performance);
      performance.now = () => now() + 40_000;
    });
    await expect(summary).toBeHidden();
    await expect(guest.getByText("Нет связи. Данные появятся, когда мы снова подтвердим доступ.")).toBeVisible();
    await guest.context().setOffline(false);
    await guest.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(summary).toBeVisible();
    await expect(summary).toHaveValue("Говорите со мной по очереди.");

    // Кому видны метки, решает только владелец — и в форме, и при подмене запроса.
    await guest.getByTestId("card-section-4").click();
    await expect(guest.getByText("Видимость меток меняет владелец.", { exact: false })).toBeVisible();
    await expect(guest.getByLabel("Кто видит")).toHaveCount(0);
    await fits(guest);
    await guest.getByText("Кто видит", { exact: true }).first().evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await guest.screenshot({ path: info.outputPath("editor-flags.png"), animations: "disabled" });
    let forged = 0;
    await guest.route("**/dashboard/family/**", async route => {
      const body = route.request().postDataBuffer()?.toString("latin1");
      if (!body?.includes('"visible_level":"medic"')) return route.continue();
      forged++;
      await route.continue({ postData: Buffer.from(body.replaceAll('"visible_level":"medic"', '"visible_level":"public"'), "latin1") });
    });
    await guest.getByTestId("card-section-5").click();
    await guest.locator("input[name=consent]").check();
    await button(guest, "Сохранить изменения").click();
    await expect(guest.getByText("Изменения сохранены.")).toBeVisible();
    await guest.unroute("**/dashboard/family/**");
    expect(forged).toBe(1);
    const { data: flags } = await db.from("medical_flags").select("note,visible_level").eq("card_id", id).order("position").throwOnError();
    expect(flags).toEqual(savedFlags);
    await expect(guest.getByText("Говорите со мной по очереди.").filter({ visible: true })).toBeVisible();
    await page.reload();
    await page.getByText("История доступа и правок").click();
    await expect(page.getByText("Данные карточки изменены")).toBeVisible();
    await shot(page, "access", 1140, 1610);
    page.once("dialog", d => d.accept());
    await button(page, "Отозвать доступ").click();
    await expect(page.getByText("Доступ закрыт.")).toBeVisible();
    await guest.bringToFront();
    await expect(guest.getByText("Говорите со мной по очереди.")).toHaveCount(0, { timeout: 20000 });
    await guest.goto(href + "?edit=1");
    await expect(guest.getByText(/Доступа нет/)).toBeVisible();
    await guest.goto("/dashboard");
    await expect(guest.getByText("Айлин")).toHaveCount(0);

    await db.from("family_reviews").update({ due_at: new Date(Date.now()-60000).toISOString() })
      .eq("card_id", id).throwOnError();
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Пора повторить проверку" })).toBeVisible();
    const before = (await telegramRequests(request)).length;
    const dispatch = () => request.get("/api/internal/telegram-outbox", {
      headers: { Authorization: "Bearer meder-e2e-local-cron" },
    });
    const workers = await Promise.all([dispatch(), dispatch()]);
    expect(workers.map(r => r.status())).toEqual([200, 200]);
    const messages = (await telegramRequests(request)).slice(before)
      .filter(r => [chat, chat + 1].includes(Number(r.payload.chat_id)));
    expect(messages).toHaveLength(1);
    expect(messages[0].payload.chat_id).toBe(chat);
    expect(messages[0].payload.text).toContain("/dashboard/cards/" + id + "/check");
    expect(messages[0].payload.text).not.toContain("Айлин");

    // Give this account a fresh grant and shorten its shift in the test database.
    const { data: shift } = await db.from("family_members").insert({
      card_id: id, member_id: member.id, email: member.email, role: "sitter", label: "Дана", hours: 1,
      accepted_at: new Date().toISOString(), deadline: new Date(Date.now() + 6000).toISOString(),
    }).select("id").single().throwOnError();
    await guest.goto("/dashboard/family/" + shift!.id);
    await expect(guest.getByRole("timer")).toBeVisible();
    await expect(guest.getByRole("heading", { name: "Айлин" })).toHaveCount(0, { timeout: 15000 });
    await guest.reload();
    await expect(guest.getByText(/Доступа нет/)).toBeVisible();
    await page.goto("/dashboard/cards/" + id + "/family");
    for (const [lang, heading] of [["English", "Card access"], ["Қазақша", "Карточкаға кіру"]]) {
      await page.getByTestId("language-toggle").click();
      await button(page, lang).click();
      await expect(page.getByRole("heading", { name: heading })).toBeVisible({ timeout: 12000 });
      await fits(page);
    }
  } finally {
    await guest.close();
    const deleted = await db.auth.admin.deleteUser(owner.id);
    const left = await db.auth.admin.deleteUser(member.id);
    expect(deleted.error).toBeNull();
    expect(left.error).toBeNull();
  }
});
