import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, deleteEqMock, updateMock, insertMock, sendResultMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  deleteEqMock: vi.fn(),
  updateMock: vi.fn(),
  insertMock: vi.fn(),
  sendResultMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: rpcMock,
    from: () => ({
      insert: insertMock,
      delete: () => ({ eq: (column: string, value: unknown) => ({ eq: (c2: string, v2: unknown) => deleteEqMock(column, value, c2, v2) }) }),
      update: (values: unknown) => ({ eq: (column: string, value: unknown) => updateMock(values, column, value) }),
    }),
  }),
}));
vi.mock("@/lib/telegram/api", () => ({
  isTelegramConfigured: () => true,
  sendMessageResult: sendResultMock,
  sendLocation: vi.fn(),
}));

import { seal } from "@/lib/telegram/outbox";
import { deliverTeamOutbox, scheduleTeamMessage, teamOutboxHealth } from "@/lib/telegram/team-outbox";

function job(id: string, text: string, attempts = 1) {
  return { id, card_id: "card-1", chat_id: -100500, envelope: seal({ text }, id), attempts, next_attempt_at: "", expires_at: "" };
}

describe("очередь сообщений команде", () => {
  beforeEach(() => {
    vi.stubEnv("TELEGRAM_OUTBOX_KEY", "test-outbox-key");
    deleteEqMock.mockResolvedValue({ error: null });
    updateMock.mockResolvedValue({ error: null });
    insertMock.mockResolvedValue({ error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("сохраняет текст зашифрованным и сразу пробует отправить", async () => {
    rpcMock.mockResolvedValue({ data: [], error: null });
    await scheduleTeamMessage("card-1", -100500, "Браслет потерян: почта a@example.com");
    const row = insertMock.mock.calls[0][0];
    expect(row).toMatchObject({ card_id: "card-1", chat_id: -100500 });
    expect(row.envelope).not.toContain("a@example.com");
    expect(rpcMock).toHaveBeenCalledWith("claim_team_outbox", { p_id: row.id });
  });

  it("доставленное удаляет, сбой Telegram оставляет для повтора", async () => {
    rpcMock.mockResolvedValue({ data: [job("11111111-1111-4111-8111-111111111111", "раз"), job("22222222-2222-4222-8222-222222222222", "два")], error: null });
    sendResultMock.mockResolvedValueOnce("sent").mockResolvedValueOnce("failed");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await deliverTeamOutbox()).toEqual({ attempted: 2, delivered: 1 });
    expect(sendResultMock).toHaveBeenCalledWith(-100500, "раз", {});
    expect(deleteEqMock).toHaveBeenCalledTimes(1);
    expect(deleteEqMock).toHaveBeenCalledWith("id", "11111111-1111-4111-8111-111111111111", "attempts", 1);
  });

  it("429 откладывает чат и не считается окончательным сбоем", async () => {
    rpcMock.mockResolvedValueOnce({ data: [job("55555555-5555-4555-8555-555555555555", "раз")], error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    sendResultMock.mockResolvedValue({ retryAfter: 90 });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await deliverTeamOutbox()).toEqual({ attempted: 1, delivered: 0 });
    expect(rpcMock).toHaveBeenLastCalledWith("defer_telegram_chat", { p_chat_id: -100500, p_seconds: 90 });
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteEqMock).not.toHaveBeenCalled();
  });

  it("недоступный чат и нерасшифровываемое задание не повторяются, а записываются как сбой", async () => {
    const unreadable = { ...job("33333333-3333-4333-8333-333333333333", "x"), envelope: "broken" };
    rpcMock.mockResolvedValue({ data: [job("44444444-4444-4444-8444-444444444444", "y"), unreadable], error: null });
    sendResultMock.mockResolvedValue("blocked");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await deliverTeamOutbox()).toEqual({ attempted: 2, delivered: 0 });
    expect(sendResultMock).toHaveBeenCalledTimes(1);
    expect(deleteEqMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ failure: "blocked", failed_at: expect.any(String) }),
      "id",
      "44444444-4444-4444-8444-444444444444",
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ failure: "undecryptable" }),
      "id",
      "33333333-3333-4333-8333-333333333333",
    );
  });

  it("состояние очереди в формате очереди родителей", async () => {
    rpcMock.mockReturnValue({ single: async () => ({ data: { pending: 2, oldest_pending_s: 600, failures_last_hour: 1 }, error: null }) });
    expect(await teamOutboxHealth()).toEqual({ pending: 2, oldestPendingS: 600, failuresLastHour: 1 });
    expect(rpcMock).toHaveBeenCalledWith("team_outbox_health");
  });
});
