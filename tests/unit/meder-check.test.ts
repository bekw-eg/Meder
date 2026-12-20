import { describe, expect, it } from "vitest";
import { reviewCard } from "@/lib/meder-check";

const card: Parameters<typeof reviewCard>[0] = {
  id: "one", summary: "Позвоните близким", is_active: true, updated_at: "v1",
  medic_access: "pin", pin_hash: "hash", card_checks: null,
  card_carriers: [{ kind: "main", enabled: true, revision: "original" }],
  contacts: [
    { priority: 2, name: "Б", phone: "8 (700) 000-00-01" },
    { priority: 1, name: "А", phone: "+7 700 000 00 01" },
  ],
};

describe("Meder Check", () => {
  it("проверяет основной номер по приоритету и не считает дубликат запасным", () => {
    const { view } = reviewCard(card, []);
    expect(view.main?.name).toBe("А");
    expect(view.backup).toBeNull();
    expect(view.ready).toBe(true);
    const contacts = [...card.contacts, { priority: 3, name: "В", phone: "+77000000002" }];
    expect(reviewCard({ ...card, contacts }, []).view.backup?.name).toBe("В");
    expect(reviewCard({ ...card, contacts: [{ priority: 0, name: "Г", phone: "" }, ...contacts] }, []).view.ready).toBe(false);
  });

  it("проверяет доступ медика, описание и активность QR", () => {
    for (const change of [{ pin_hash: null }, { summary: " " }, { is_active: false }, { contacts: [] }]) {
      expect(reviewCard({ ...card, ...change }, [1]).view.ready).toBe(false);
    }
    const emergency = { ...card, medic_access: "break_glass" as const, pin_hash: null };
    expect(reviewCard(emergency, []).view.ready).toBe(false);
    expect(reviewCard(emergency, [1]).view.ready).toBe(true);
  });

  it("отзывает устаревшие подтверждения при изменении данных или получателей", () => {
    const { fingerprint } = reviewCard(card, [1, 2]);
    const saved = { ...card, card_checks: {
      card_id: card.id, fingerprint, started_at: "start", scanned_at: "scan",
      completed_at: "end", revision: "rev", telegram: "received",
    } };
    expect(reviewCard(saved, [1, 2]).view.step).toBe(4);
    const main = card.card_carriers[0];
    const extra = { kind: "extra", enabled: true, revision: "pack" };
    expect(reviewCard({ ...saved, card_carriers: [main, extra] }, [1, 2]).view.step).toBe(4);
    expect(reviewCard({ ...saved, card_carriers: [{ ...main, enabled: false }, extra] }, [1, 2]).view)
      .toMatchObject({ step: 1, mainDisabled: true, ready: false });
    expect(reviewCard({ ...saved, card_carriers: [{ ...main, revision: "new" }, extra] }, [1, 2]).view.step).toBe(1);
    expect(reviewCard(saved, [2]).view).toMatchObject({ step: 3, completed: null, telegram: "pending" });
    expect(reviewCard({ ...saved, updated_at: "v2" }, [1, 2]).view.step).toBe(1);
    expect(reviewCard({ ...saved, contacts: card.contacts.slice(1) }, [1, 2]).view.step).toBe(1);
  });
});
