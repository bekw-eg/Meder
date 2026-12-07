import { beforeEach, describe, expect, it, vi } from "vitest";
import { noStoreJson } from "@/lib/http";

const loadActiveCardMock = vi.fn();
const logScanMock = vi.fn();
const registerPinAttemptMock = vi.fn();
const resolveCardPhotoForLevelMock = vi.fn();
const currentUserIdIfSignedInMock = vi.fn();
const notifyScanMock = vi.fn();
const verifyPinMock = vi.fn();
const hasNotificationChatsMock = vi.fn();
const hitLimitMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: (fn: () => void) => fn(),
  };
});
vi.mock("@/lib/public-card", () => ({
  loadActiveCard: (...args: unknown[]) => loadActiveCardMock(...args),
  logScan: (...args: unknown[]) => logScanMock(...args),
  registerPinAttempt: (...args: unknown[]) => registerPinAttemptMock(...args),
  resolveCardPhotoForLevel: (...args: unknown[]) => resolveCardPhotoForLevelMock(...args),
}));
vi.mock("@/lib/auth", () => ({
  currentUserIdIfSignedIn: () => currentUserIdIfSignedInMock(),
}));
vi.mock("@/lib/notify", () => ({
  notifyScan: (...args: unknown[]) => notifyScanMock(...args),
  hasNotificationChats: (...args: unknown[]) => hasNotificationChatsMock(...args),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientKey: () => "client-1",
  hitLimit: (...args: unknown[]) => hitLimitMock(...args),
}));
vi.mock("@/lib/pin", () => ({
  verifyPin: (...args: unknown[]) => verifyPinMock(...args),
}));

import { POST as emergencyPost } from "@/app/c/[code]/emergency/route";
import { POST as medicPost } from "@/app/c/[code]/medic/route";

const SAMPLE_LOADED = {
  card: {
    id: "card-1",
    person_name: "Арман",
    birth_year: 2017,
    birth_date: "2017-05-14",
    photo_url: null,
    summary: "Аутизм",
    do_list: ["Говорите спокойно"],
    dont_list: ["Не кричите"],
    public_fields: { birth_year: false, photo: false },
    weight_kg: 28,
    medications: "Леветирацетам",
    rescue_meds: "Буколам 5 мг",
    updated_at: "2026-11-20T10:00:00Z",
  },
  photoPath: null,
  ownerId: "owner-1",
  pinHash: "hashed",
  medicAccess: "break_glass" as const,
  missing: false,
  seizureMinutes: 5,
  communicator: [],
  flags: [{ type: "allergy" as const, note: "Пенициллин", visible_level: "medic" as const, position: 0 }],
  contacts: [
    { name: "Мама", relation: "мама", phone: "+7 700 000 00 01", priority: 0 },
    { name: "Папа", relation: "папа", phone: "+7 700 000 00 02", priority: 1 },
  ],
};

function makeRequest(body: unknown) {
  return new Request("http://localhost/c/abc/emergency", {
    method: "POST",
    headers: { "Content-Type": "application/json", "user-agent": "Mozilla/5.0 Android Chrome" },
    body: JSON.stringify(body),
  });
}

function makeEmergencyCtx(code = "abc") {
  return { params: Promise.resolve({ code }) } as Parameters<typeof emergencyPost>[1];
}

function makeMedicCtx(code = "abc") {
  return { params: Promise.resolve({ code }) } as Parameters<typeof medicPost>[1];
}

describe("noStoreJson и API доступа медика", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentUserIdIfSignedInMock.mockResolvedValue(null);
    logScanMock.mockResolvedValue({ id: "scan-1", isNew: true });
    resolveCardPhotoForLevelMock.mockResolvedValue(null);
    hasNotificationChatsMock.mockResolvedValue(true);
    hitLimitMock.mockResolvedValue("allowed");
  });

  it("noStoreJson выставляет Cache-Control: no-store и статус", async () => {
    const res = noStoreJson({ ok: true }, 201);
    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true });
  });

  it("POST /emergency: требует confirm: true, проверяет режим break_glass и отдаёт медданные", async () => {
    const bad = await emergencyPost(makeRequest({ confirm: false }), makeEmergencyCtx());
    expect(bad.status).toBe(400);

    loadActiveCardMock.mockResolvedValueOnce(null);
    const missing = await emergencyPost(makeRequest({ confirm: true }), makeEmergencyCtx());
    expect(missing.status).toBe(404);

    loadActiveCardMock.mockResolvedValueOnce({ ...SAMPLE_LOADED, medicAccess: "pin" });
    const forbidden = await emergencyPost(makeRequest({ confirm: true }), makeEmergencyCtx());
    expect(forbidden.status).toBe(403);

    loadActiveCardMock.mockResolvedValueOnce(SAMPLE_LOADED);
    const ok = await emergencyPost(makeRequest({ confirm: true }), makeEmergencyCtx());
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Cache-Control")).toBe("no-store");
    const json = (await ok.json()) as {
      view: { weightKg: number; rescueMeds: string; birthDate: string | null; contacts: unknown[]; flags: unknown[] };
    };
    expect(json.view.weightKg).toBe(28);
    expect(json.view.rescueMeds).toBe("Буколам 5 мг");
    expect(json.view.flags).toHaveLength(1);
    // Нажать кнопку может любой: без полной даты рождения и номеров семьи кроме главного.
    expect(json.view.birthDate).toBeNull();
    expect(json.view.contacts).toHaveLength(1);
    expect(resolveCardPhotoForLevelMock).toHaveBeenCalledWith(expect.anything(), "public");
    expect(notifyScanMock).toHaveBeenCalledWith(expect.objectContaining({ level: "emergency" }));
  });

  it("POST /emergency: без подключённых уведомлений экстренный доступ не работает", async () => {
    loadActiveCardMock.mockResolvedValueOnce(SAMPLE_LOADED);
    hasNotificationChatsMock.mockResolvedValueOnce(false);
    const res = await emergencyPost(makeRequest({ confirm: true }), makeEmergencyCtx());
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "not_available" });
    expect(logScanMock).not.toHaveBeenCalled();
    expect(notifyScanMock).not.toHaveBeenCalled();

    loadActiveCardMock.mockResolvedValueOnce(SAMPLE_LOADED);
    hasNotificationChatsMock.mockRejectedValueOnce(new Error("db down"));
    const down = await emergencyPost(makeRequest({ confirm: true }), makeEmergencyCtx());
    expect(down.status).toBe(503);
  });

  it("POST /emergency: сверх лимита с одного клиента — 429 без записи и уведомления", async () => {
    loadActiveCardMock.mockResolvedValueOnce(SAMPLE_LOADED);
    hitLimitMock.mockResolvedValueOnce("limited");
    const res = await emergencyPost(makeRequest({ confirm: true }), makeEmergencyCtx());
    expect(res.status).toBe(429);
    expect(logScanMock).not.toHaveBeenCalled();
    expect(notifyScanMock).not.toHaveBeenCalled();
  });

  it("POST /medic: возвращает 429 при превышении лимита попыток и 401 при неверном ПИН", async () => {
    loadActiveCardMock.mockResolvedValueOnce({ ...SAMPLE_LOADED, medicAccess: "pin" });
    registerPinAttemptMock.mockResolvedValueOnce("limited");
    const limited = await medicPost(makeRequest({ pin: "1234" }), makeMedicCtx());
    expect(limited.status).toBe(429);

    loadActiveCardMock.mockResolvedValueOnce({ ...SAMPLE_LOADED, medicAccess: "pin" });
    registerPinAttemptMock.mockResolvedValueOnce("allowed");
    verifyPinMock.mockResolvedValueOnce(false);
    const wrong = await medicPost(makeRequest({ pin: "0000" }), makeMedicCtx());
    expect(wrong.status).toBe(401);
  });
});
