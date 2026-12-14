import { beforeEach, describe, expect, it, vi } from "vitest";
import { resendConfirmation, signUp } from "@/app/login/actions";

const { signUpMock, resendMock, cookieSetMock, cookieGetMock } = vi.hoisted(() => ({
  signUpMock: vi.fn(), resendMock: vi.fn(), cookieSetMock: vi.fn(), cookieGetMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ set: cookieSetMock, get: cookieGetMock }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signUp: signUpMock, resend: resendMock } }),
}));
vi.mock("@/lib/i18n/server", () => ({ getLocale: async () => "ru" }));
vi.mock("@/lib/env", () => ({ siteUrl: () => "http://localhost:3100" }));

const email = "signup@meder.test";

function signupForm() {
  const form = new FormData();
  form.set("email", email);
  form.set("password", "test-password");
  return form;
}

describe("signUp", () => {
  beforeEach(() => signUpMock.mockReset());

  it.each(["user_already_exists", "email_exists"])("shows the occupied email for %s", async (code) => {
    signUpMock.mockResolvedValue({
      data: { user: null, session: null },
      error: { code },
    });

    expect(await signUp({}, signupForm())).toEqual({
      error: "Эта почта уже используется.",
      email,
      emailInUse: true,
    });
  });

  it("does not say a confirmation was sent for an existing account returned as a placeholder", async () => {
    signUpMock.mockResolvedValue({
      data: { user: { identities: [] }, session: null },
      error: null,
    });

    expect(await signUp({}, signupForm())).toMatchObject({ emailInUse: true, email });
  });

  it("asks a new user to open their confirmation email", async () => {
    signUpMock.mockResolvedValue({
      data: { user: { identities: [{ provider: "email" }] }, session: null },
      error: null,
    });

    expect(await signUp({}, signupForm())).toMatchObject({
      message: "Мы отправили письмо со ссылкой. Откройте его, чтобы подтвердить почту и войти.",
      email,
    });
  });

  it("keeps signup errors unrelated to address ownership generic", async () => {
    signUpMock.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "over_email_send_rate_limit" },
    });

    expect(await signUp({}, signupForm())).toEqual({
      error: "Не удалось зарегистрироваться. Попробуйте другой email или пароль.",
      email,
    });
  });
});

describe("resendConfirmation", () => {
  beforeEach(() => {
    resendMock.mockReset();
    cookieGetMock.mockReset();
    cookieSetMock.mockClear();
  });

  it("rejects invalid emails without calling Supabase", async () => {
    const form = new FormData();
    form.set("email", "invalid");
    expect(await resendConfirmation({}, form)).toHaveProperty("error");
    expect(resendMock).not.toHaveBeenCalled();
  });

  it("enforces the cooldown on the server", async () => {
    const retryAt = Date.now() + 30_000;
    cookieGetMock.mockReturnValue({ value: String(retryAt) });
    expect(await resendConfirmation({}, signupForm())).toMatchObject({ retryAt, error: "Подождите перед повторной отправкой." });
    expect(resendMock).not.toHaveBeenCalled();
  });

  it("resends confirmation to the registered address with the existing callback", async () => {
    resendMock.mockResolvedValue({ error: null });
    const state = await resendConfirmation({}, signupForm());
    expect(state.message).toBeTruthy();
    expect(state.retryAt).toBeGreaterThan(Date.now());
    expect(cookieSetMock).toHaveBeenCalled();
    expect(resendMock).toHaveBeenCalledWith({
      type: "signup", email, options: { emailRedirectTo: "http://localhost:3100/auth/confirm" },
    });
  });

  it("reports a delivery failure instead of claiming the email was sent", async () => {
    resendMock.mockResolvedValue({ error: { status: 503 } });
    const state = await resendConfirmation({}, signupForm());
    expect(state.error).toBeTruthy();
    expect(state.message).toBeUndefined();
  });
});
