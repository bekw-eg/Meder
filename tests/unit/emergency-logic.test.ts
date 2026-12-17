import { beforeEach, describe, expect, it, vi } from "vitest";

const loadActiveCardMock = vi.fn();
const logScanMock = vi.fn();
const notifyScanMock = vi.fn();
const notifySeizureMock = vi.fn();
const currentUserIdIfSignedInMock = vi.fn();
const notFoundMock = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

/** Цепочка запроса supabase-js: запоминает вызовы, результат — из `result`. */
const calls: [string, unknown[]][] = [];
let result: { data: unknown; error: unknown } = { data: { id: "scan-1" }, error: null };
const builder: Record<string, (...args: unknown[]) => unknown> = {};
for (const method of ["from", "update", "eq", "gte", "or", "is", "not", "select"]) {
  builder[method] = (...args: unknown[]) => {
    calls.push([method, args]);
    return builder;
  };
}
builder.maybeSingle = async () => result;

vi.mock("server-only", () => ({}));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: (fn: () => void) => fn() };
});
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "Mozilla/5.0 (Linux; Android 14) Chrome/130.0" }),
}));
vi.mock("next/navigation", () => ({ notFound: () => notFoundMock() }));
vi.mock("@/lib/public-card", () => ({
  loadActiveCard: (...args: unknown[]) => loadActiveCardMock(...args),
  lookupCardCode: async (...args: unknown[]) => {
    const loaded = await loadActiveCardMock(...args);
    return loaded ? { kind: "card", loaded, viaBracelet: false } : null;
  },
  logScan: (...args: unknown[]) => logScanMock(...args),
  resolveCardPhotoForLevel: async () => null,
}));
vi.mock("@/lib/auth", () => ({ currentUserIdIfSignedIn: () => currentUserIdIfSignedInMock() }));
vi.mock("@/lib/notify", () => ({
  notifyScan: (...args: unknown[]) => notifyScanMock(...args),
  notifyLostBraceletScan: async () => {},
  notifySeizure: (...args: unknown[]) => notifySeizureMock(...args),
  hasNotificationChats: async () => true,
}));
vi.mock("@/lib/rate-limit", () => ({
  clientKey: () => "client-1",
  hitLimit: async () => "allowed",
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => builder }));
vi.mock("@/app/c/[code]/card-screen", () => ({ CardScreen: () => null }));

import CardPage from "@/app/c/[code]/page";
import { POST as seizurePost } from "@/app/c/[code]/seizure/route";

const LOADED = {
  card: {
    id: "card-1",
    person_name: "Арман",
    birth_year: null,
    birth_date: null,
    photo_url: null,
    summary: "",
    do_list: [],
    dont_list: [],
    public_fields: {},
    updated_at: "2026-12-01T10:00:00Z",
  },
  photoPath: null,
  ownerId: "owner-1",
  pinHash: null,
  medicAccess: "break_glass" as const,
  missing: true,
  seizureMinutes: 5,
  communicator: [],
  flags: [],
  contacts: [],
};

const SCAN_ID = "7d1f3c1e-2b9a-4c55-9a51-0f6f1d2b3c4d";

function seizure(body: unknown) {
  const request = new Request("http://localhost/c/abc/seizure", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: "meder_scan=22222222-2222-4222-8222-222222222222",
    },
    body: JSON.stringify(body),
  });
  return seizurePost(request, { params: Promise.resolve({ code: "abc" }) } as Parameters<typeof seizurePost>[1]);
}

function call(method: string) {
  return calls.filter(([m]) => m === method).map(([, args]) => args);
}

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  result = { data: { id: SCAN_ID }, error: null };
  loadActiveCardMock.mockResolvedValue(LOADED);
  currentUserIdIfSignedInMock.mockResolvedValue(null);
});

describe("таймер приступа: повторный приступ", () => {
  it("start сбрасывает прошлый приступ и принимается, если тот закончился или начался давно", async () => {
    const res = await seizure({ scanId: SCAN_ID, event: "start" });
    expect(await res.json()).toEqual({ status: "noted" });

    expect(call("update")[0][0]).toEqual({
      seizure_started_at: expect.any(String),
      seizure_overdue_at: null,
      seizure_duration_s: null,
    });
    const [filter] = call("or")[0] as [string];
    expect(filter).toMatch(/^seizure_started_at\.is\.null,seizure_duration_s\.not\.is\.null,seizure_started_at\.lt\."/);
    expect(call("is")).toEqual([]);
    expect(notifySeizureMock).toHaveBeenCalledWith(expect.objectContaining({ event: "start" }));
  });

  it("частый повторный start не уведомляет", async () => {
    result = { data: null, error: null };
    const res = await seizure({ scanId: SCAN_ID, event: "start" });
    expect(await res.json()).toEqual({ status: "already_noted" });
    expect(notifySeizureMock).not.toHaveBeenCalled();
  });

  it("overdue и end — один раз и только после start", async () => {
    await seizure({ scanId: SCAN_ID, event: "end", seconds: 90 });
    expect(call("is")).toEqual([["seizure_duration_s", null]]);
    expect(call("not")).toEqual([["seizure_started_at", "is", null]]);
    expect(call("or")).toEqual([]);
    expect(notifySeizureMock).toHaveBeenCalledWith(expect.objectContaining({ event: "end", durationS: 90 }));
  });
});

describe("карточка в режиме «Пропал»", () => {
  it("новое открытие — срочное уведомление", async () => {
    logScanMock.mockResolvedValue({ id: SCAN_ID, isNew: true });
    await CardPage({ params: Promise.resolve({ code: "abc" }), searchParams: Promise.resolve({}) });
    expect(notifyScanMock).toHaveBeenCalledWith(expect.objectContaining({ missing: true, level: "public" }));
  });

  it("перезагрузка или смена языка в пределах окна журнала — без повторного уведомления", async () => {
    logScanMock.mockResolvedValue({ id: SCAN_ID, isNew: false });
    await CardPage({ params: Promise.resolve({ code: "abc" }), searchParams: Promise.resolve({}) });
    expect(notifyScanMock).not.toHaveBeenCalled();
  });
});
