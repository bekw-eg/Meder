import { describe, expect, it } from "vitest";
import { LOCALES } from "@/lib/i18n";
import { rescueStage, type RescueIncident } from "@/lib/rescue";
import { rescueNotification, visitorRescue } from "@/lib/rescue-server";
import { rescueText } from "@/lib/rescue-text";

describe("Meder Rescue", () => {
  const row: RescueIncident = {
    id: "fixture", started_at: "start", expires_at: "end", queued: true, geo: null, messages: [],
    acknowledged_at: null, leaving_at: null, closed_at: null,
  };

  it("не принимает отправку в Telegram за ответ семьи", () => {
    expect(rescueStage(row)).toBe("sent");
    const seen = { ...row, acknowledged_at: "read" };
    expect(rescueStage(seen)).toBe("acknowledged");
    const leaving = { ...seen, leaving_at: "departed" };
    expect(rescueStage(leaving)).toBe("leaving");
    expect(rescueStage({ ...leaving, closed_at: "closed" })).toBe("closed");
  });

  it("экранирует имя и пользовательский текст в уведомлениях на трёх языках", () => {
    for (const locale of LOCALES) {
      const text = rescueNotification(locale, "A & B", "<b>test</b>", undefined, row.id);
      expect(text).toContain(rescueText(locale)("unverified"));
      expect(text).toContain("A &amp; B");
      expect(text).toContain("&lt;b&gt;test&lt;/b&gt;");
      expect(text).toContain("/dashboard?rescue=fixture#rescue");
      expect(text).not.toContain("maps.google");
    }
  });

  it("отклоняет лишние права, неверную геопозицию и неподписанные запросы до обращения к БД", async () => {
    const start = { action: "start", key: "a".repeat(32), text: "вход" };
    function post(command: object) {
      return visitorRescue(new Request("https://example.test", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ scan: "22222222-2222-4222-8222-222222222222", token: "invalid", command }),
      }), "rescue-demo-code-1234");
    }
    expect((await post(start)).status).toBe(403);
    for (const payload of [
      { action: "ack", id: "22222222-2222-4222-8222-222222222222" },
      { ...start, owner: "forged" }, { ...start, text: "  " }, { ...start, text: "a".repeat(241) },
      { ...start, geo: { lat: 91, lng: 20, accuracy: null } },
    ]) expect((await post(payload)).status).toBe(400);
  });
});
