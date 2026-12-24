import { expect, test } from "@playwright/test";
import { voiceClips } from "../../src/lib/meder-voice";

test("язык голоса совпадает с языком страницы до ручного выбора", async ({ page }, info) => {
  for (const [locale, width] of [["kk", 320], ["en", 1280]] as const) {
    await page.setViewportSize({ width, height: 720 });
    await page.context().addCookies([{ name: "meder_lang", value: locale, url: info.project.use.baseURL! }]);
    await page.goto("/communicator");
    await expect(page.getByRole("combobox")).toHaveValue(locale);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await page.screenshot({ path: info.outputPath(`voice-${locale}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("Meder Voice работает без системных голосов, сохраняет тихий режим и читает по порядку", async ({ page }, info) => {
  const tracks: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/voice/")) tracks.push(path);
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      document.documentElement.dataset.played = JSON.stringify([
        ...JSON.parse(document.documentElement.dataset.played || "[]"), offset,
      ]);
      start.call(this, when, offset, duration);
    };
  });
  const played = () => page.evaluate(() => JSON.parse(document.documentElement.dataset.played || "[]"));
  await page.goto("/communicator");
  const toggle = page.getByRole("switch", { name: /Meder Voice/ });
  const language = page.getByRole("combobox", { name: "Язык озвучки" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(toggle).toBeChecked();
  await expect(language).toHaveValue("ru");
  await expect(button("Озвучить")).toBeDisabled();
  await expect.poll(played).toEqual([]);
  await page.screenshot({ path: info.outputPath("voice.png") });
  // Фонограмма языка загружается заранее, пока есть сеть.
  await expect.poll(() => tracks).toEqual(["/voice/ru.mp3"]);
  await toggle.click();
  tracks.length = 0;
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await button("Мама / папа").click();
  await button("Хочу пить").click();
  expect(tracks).toEqual([]);
  await language.selectOption("kk");
  await button("Озвучить").click();
  await expect(button("Стоп")).toBeVisible();
  await expect.poll(played).toEqual([voiceClips.kk.parent.start]);
  await page.screenshot({ path: info.outputPath("speaking.png") });
  await expect.poll(played).toEqual([voiceClips.kk.parent.start, voiceClips.kk.drink.start]);
  await expect(button("Озвучить")).toBeEnabled();
  await button("Озвучить").click();
  await button("Стоп").click();
  await expect(button("Озвучить")).toBeEnabled();
  await button("Показать").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(voiceClips.kk.drink.text)).toBeVisible();
  await dialog.getByRole("button", { name: "Озвучить · Хочу пить" }).click();
  await expect(dialog.getByRole("button", { name: "Стоп" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button("Озвучить")).toBeEnabled();
  await language.selectOption("en");
  await toggle.click();
  await button("Мне страшно").click();
  await expect.poll(async () => (await played()).at(-1)).toBe(voiceClips.en.scared.start);
  await button("Очистить всё").click();
  await expect(button("Озвучить")).toBeDisabled();
  await language.selectOption("ru");
  await button("Слишком шумно").click();
  await expect.poll(async () => (await played()).at(-1)).toBe(voiceClips.ru.loud.start);
  expect(tracks).toEqual(["/voice/kk.mp3", "/voice/en.mp3", "/voice/ru.mp3"]);
});

test("после открытия коммуникатора голос работает без сети и не выдаёт выбор", async ({ page, context }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      document.documentElement.dataset.played = String(offset);
      start.call(this, when, offset, duration);
    };
  });
  const voice: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/voice/")) voice.push(request.method() + " " + new URL(request.url()).pathname + (request.postData() ?? ""));
  });
  await page.goto("/demo");
  // Пока коммуникатор закрыт, карточка звук не загружает.
  await page.waitForTimeout(1500);
  expect(voice).toEqual([]);
  const loaded = page.waitForResponse(response => response.url().includes("/voice/ru.mp3?v="));
  await page.getByRole("button", { name: "Помочь с общением" }).click();
  await (await loaded).finished();

  await context.setOffline(true);
  const sent: string[] = [];
  page.on("request", request => sent.push(request.url()));
  const editor = page.getByRole("dialog");
  for (const [name, item] of [["Хочу пить", "drink"], ["Мне страшно", "scared"]] as const) {
    await editor.getByRole("button", { name, exact: true }).click();
    await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.played)))
      .toBe(voiceClips.ru[item].start);
  }
  await expect(editor.getByRole("alert")).toHaveCount(0);
  expect(voice).toEqual(["GET /voice/ru.mp3"]);
  expect(sent.filter(url => !url.includes("/_next/") && !url.includes("__nextjs") && !url.includes("/favicon"))).toEqual([]);
  await context.setOffline(false);
});

test("при ошибке сети остаётся показ картинок и можно повторить озвучку", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
  });
  const packs = "**/voice/ru.mp3*";
  await page.route(packs, route => route.abort());
  await page.goto("/demo");
  await page.getByRole("button", { name: "Помочь с общением" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByRole("button", { name: "Мама / папа", exact: true }).click();
  await expect(editor.getByRole("alert")).toContainText("Не удалось воспроизвести");
  await expect(editor.getByRole("button", { name: "Показать" })).toBeEnabled();
  await page.unroute(packs);
  await editor.getByRole("button", { name: "Озвучить" }).click();
  await expect(editor.getByRole("button", { name: "Стоп" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).toBeHidden();
  await page.getByRole("button", { name: "Картинки для общения" }).click();
  await expect(editor.getByRole("button", { name: "Озвучить" })).toBeEnabled();
  await expect(editor.getByRole("alert")).toHaveCount(0);
});

test("все 39 резервных фраз декодируются в браузере без обрезки", async ({ page }) => {
  await page.goto("/communicator");
  const issues = await page.evaluate(async tracks => {
    const context = new OfflineAudioContext(1, 1, 22050);
    const errors: string[] = [];
    for (const [locale, clips] of Object.entries(tracks)) {
      const bytes = await (await fetch("/voice/" + locale + ".mp3")).arrayBuffer();
      const buffer = await context.decodeAudioData(bytes);
      const data = buffer.getChannelData(0);
      for (const [item, { start, duration }] of Object.entries(clips)) {
        const clip = data.subarray(Math.round(start * buffer.sampleRate), Math.round((start + duration) * buffer.sampleRate));
        const margin = Math.round(0.03 * buffer.sampleRate);
        const hasSound = (value: number) => Math.abs(value) > 0.01;
        if (!clip.some(hasSound) || clip.subarray(0, margin).some(hasSound) || clip.subarray(-margin).some(hasSound)) {
          errors.push(locale + "/" + item);
        }
      }
    }
    return errors;
  }, voiceClips);
  expect(issues).toEqual([]);
});
