import { beforeEach, describe, expect, it, vi } from "vitest";
import { signUp } from "@/app/login/actions";

const { signUpMock } = vi.hoisted(() => ({ signUpMock: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signUp: signUpMock } }),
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

    expect(await signUp({}, signupForm())).toEqual({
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
