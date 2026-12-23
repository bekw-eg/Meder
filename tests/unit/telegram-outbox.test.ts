import { afterEach, expect, it, vi } from "vitest";

const { insert, claim, rpc, send, acknowledge } = vi.hoisted(() => ({
  insert: vi.fn(),
  claim: vi.fn(),
  rpc: vi.fn(),
  send: vi.fn(),
  acknowledge: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      insert,
      delete: () => ({ eq: () => ({ eq: acknowledge }) }),
    }),
    rpc: (name: string, args: unknown) => (name === "claim_telegram_outbox" ? claim(name, args) : rpc(name, args)),
  }),
}));
vi.mock("@/lib/telegram/api", () => ({
  isTelegramConfigured: () => true,
  sendMessageResult: send,
  sendLocation: vi.fn(),
}));

import { deliverQueuedTelegram, enqueueTelegram, isOutboxHealthy, unseal } from "@/lib/telegram/outbox";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("шифрует содержимое и подтверждает задание только после успешной отправки", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "isolated-test-key");
  insert.mockResolvedValue({ error: null });
  acknowledge.mockResolvedValue({ error: null });
  send.mockResolvedValueOnce("failed").mockResolvedValueOnce("sent");

  const text = "Тестовая карточка: координаты 10, 20";
  const batch = await enqueueTelegram("card-test", [111], { text });
  const [job] = insert.mock.calls[0][0];
  expect(job.batch_id).toBe(batch);
  expect(job.envelope).not.toContain(text);

  claim.mockResolvedValueOnce({ data: [{ ...job, attempts: 1 }], error: null });
  expect(await deliverQueuedTelegram(batch)).toEqual({ attempted: 1, delivered: 0 });
  expect(acknowledge).not.toHaveBeenCalled();

  claim.mockResolvedValueOnce({ data: [{ ...job, attempts: 2 }], error: null });
  expect(await deliverQueuedTelegram()).toEqual({ attempted: 1, delivered: 1 });
  expect(send).toHaveBeenLastCalledWith(111, text, expect.any(Object));
  expect(acknowledge).toHaveBeenCalledWith("attempts", 2);
});

it("заблокированный чат отвязывается сразу, а не крутится до истечения", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "isolated-test-key");
  insert.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ data: true, error: null });
  send.mockResolvedValueOnce("blocked");
  await enqueueTelegram("card-test", [333], { text: "тест" });
  const [job] = insert.mock.calls[0][0];
  claim.mockResolvedValueOnce({ data: [{ ...job, attempts: 1 }], error: null });

  expect(await deliverQueuedTelegram()).toEqual({ attempted: 1, delivered: 0 });
  expect(rpc).toHaveBeenCalledWith("drop_blocked_telegram_chat", { p_chat_id: 333 });
  expect(acknowledge).not.toHaveBeenCalled();
});

it("429 откладывает чат на срок из ответа, задание остаётся в очереди", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "isolated-test-key");
  insert.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ data: null, error: null });
  send.mockResolvedValueOnce({ retryAfter: 40 });
  await enqueueTelegram("card-test", [444], { text: "тест" });
  const [job] = insert.mock.calls[0][0];
  claim.mockResolvedValueOnce({ data: [{ ...job, attempts: 1 }], error: null });

  expect(await deliverQueuedTelegram()).toEqual({ attempted: 1, delivered: 0 });
  expect(rpc).toHaveBeenCalledWith("defer_telegram_chat", { p_chat_id: 444, p_seconds: 40 });
  expect(acknowledge).not.toHaveBeenCalled();
});

it("если отметить доставку не удалось, пробует ещё раз, а сообщение повторно не шлёт", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "isolated-test-key");
  insert.mockResolvedValue({ error: null });
  send.mockResolvedValueOnce("sent");
  acknowledge.mockResolvedValueOnce({ error: { message: "db" } }).mockResolvedValueOnce({ error: null });
  await enqueueTelegram("card-test", [111], { text: "тест" });
  const [job] = insert.mock.calls[0][0];
  claim.mockResolvedValueOnce({ data: [{ ...job, attempts: 1 }], error: null });

  expect(await deliverQueuedTelegram()).toEqual({ attempted: 1, delivered: 1 });
  expect(acknowledge).toHaveBeenCalledTimes(2);
  expect(send).toHaveBeenCalledTimes(1);
});

it("ротация: задание, зашифрованное старым ключом, читается через TELEGRAM_OUTBOX_KEY_PREVIOUS", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key-before");
  insert.mockResolvedValue({ error: null });
  await enqueueTelegram("card-test", [111], { text: "старый ключ" });
  const [job] = insert.mock.calls[0][0];

  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key-after");
  expect(unseal(job.envelope, job.id)).toBeNull();

  vi.stubEnv("TELEGRAM_OUTBOX_KEY", "new-outbox-key");
  vi.stubEnv("TELEGRAM_OUTBOX_KEY_PREVIOUS", "service-key-before");
  expect(unseal(job.envelope, job.id)).toEqual({ text: "старый ключ" });
});

it("нерасшифрованное задание сразу уходит в недоставленные", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "key-a");
  insert.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ data: null, error: null });
  await enqueueTelegram("card-test", [111], { text: "x" });
  const [job] = insert.mock.calls[0][0];
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "key-b");
  vi.spyOn(console, "error").mockImplementation(() => {});
  claim.mockResolvedValueOnce({ data: [{ ...job, attempts: 1 }], error: null });

  expect(await deliverQueuedTelegram()).toEqual({ attempted: 1, delivered: 0 });
  expect(rpc).toHaveBeenCalledWith("fail_telegram_job", { p_job_id: job.id, p_reason: "undecryptable" });
  expect(send).not.toHaveBeenCalled();
});

it("очередь нездорова, если стоит дольше 15 минут или есть недоставленные по нашей вине", () => {
  expect(isOutboxHealthy({ pending: 0, oldestPendingS: 0, failuresLastHour: 0 })).toBe(true);
  expect(isOutboxHealthy({ pending: 3, oldestPendingS: 16 * 60, failuresLastHour: 0 })).toBe(false);
  expect(isOutboxHealthy({ pending: 0, oldestPendingS: 0, failuresLastHour: 1 })).toBe(false);
});
