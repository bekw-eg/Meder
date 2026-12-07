import { afterEach, expect, it, vi } from "vitest";

const { insert, claim, send, acknowledge } = vi.hoisted(() => ({
  insert: vi.fn(),
  claim: vi.fn(),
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
    rpc: claim,
  }),
}));
vi.mock("@/lib/telegram/api", () => ({
  isTelegramConfigured: () => true,
  sendMessage: send,
  sendLocation: vi.fn(),
}));

import { deliverQueuedTelegram, enqueueTelegram } from "@/lib/telegram/outbox";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("шифрует содержимое и подтверждает задание только после успешной отправки", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "isolated-test-key");
  insert.mockResolvedValue({ error: null });
  acknowledge.mockResolvedValue({ error: null });
  send.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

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
