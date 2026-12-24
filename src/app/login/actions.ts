"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNextPath } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { getLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { emailSchema } from "@/lib/validation/password";

export type AuthState = { error?: string; message?: string; email?: string; emailInUse?: boolean; unconfirmed?: boolean; retryAt?: number };

const FLOW_COOKIE = "meder_flow";
const RESEND_COOKIE = "meder_confirmation_retry";
const CONFIRMATION_COOLDOWN_MS = 60_000;

async function confirmationCooldown() {
  const retryAt = Date.now() + CONFIRMATION_COOLDOWN_MS;
  (await cookies()).set(RESEND_COOKIE, String(retryAt), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60,
    path: "/login",
  });
  return retryAt;
}

export async function resendConfirmation(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const email = parsed.data;
  const storedRetry = Number((await cookies()).get(RESEND_COOKIE)?.value);
  if (Number.isFinite(storedRetry) && storedRetry > Date.now()) {
    return { error: "Подождите перед повторной отправкой.", email, retryAt: storedRetry };
  }
  const retryAt = await confirmationCooldown();
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${siteUrl()}/auth/confirm` },
  });
  if (error) {
    return {
      error: error.status === 429
        ? "Слишком много запросов. Попробуйте позже."
        : "Не удалось отправить письмо. Попробуйте ещё раз.",
      email,
      retryAt,
    };
  }
  return { message: "Если адрес ожидает подтверждения, мы отправили новое письмо.", email, retryAt };
}

const credentialsSchema = z.object({
  email: z.email("Введите корректный email").max(254),
  password: z.string().min(8, "Пароль — минимум 8 символов").max(72, "Пароль слишком длинный"),
});

const signUpSchema = credentialsSchema.extend({
  displayName: z.string().trim().max(80, "Имя слишком длинное").optional(),
});

export async function signInWithGoogle(form: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl()}/auth/confirm` },
  });
  if (error || !data.url) redirect("/login?error=google");
  const next = safeNextPath(form.get("next"));
  (await cookies()).set(FLOW_COOKIE, `google:${next}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/auth",
  });
  redirect(data.url);
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const parsed = credentialsSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Не уточняем, что именно не так: email или пароль.
    return { error: "Неверный email или пароль, либо почта ещё не подтверждена.", email, unconfirmed: true };
  }
  redirect(safeNextPath(formData.get("next")));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const parsed = signUpSchema.safeParse({
    email,
    password: formData.get("password"),
    displayName: formData.get("displayName") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const [supabase, locale] = await Promise.all([createClient(), getLocale()]);
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/confirm`,
      data: { locale, ...(parsed.data.displayName ? { display_name: parsed.data.displayName } : {}) },
    },
  });
  // При включённом подтверждении Supabase может вернуть пустой список identities для занятого адреса.
  if (error?.code === "user_already_exists" || error?.code === "email_exists" || data.user?.identities?.length === 0) {
    return { error: "Эта почта уже используется.", email, emailInUse: true };
  }
  if (error) {
    return { error: "Не удалось зарегистрироваться. Попробуйте другой email или пароль.", email };
  }
  // Если подтверждение почты выключено, сессия уже есть.
  if (data.session) redirect("/dashboard");

  return {
    message: "Мы отправили письмо со ссылкой. Откройте его, чтобы подтвердить почту и войти.",
    email,
    retryAt: await confirmationCooldown(),
  };
}

/**
 * Запрос письма для сброса пароля. Ответ всегда одинаковый, существует ли
 * такой email или нет, — иначе страница выдавала бы, кто зарегистрирован.
 */
export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const parsed = z.object({ email: emailSchema }).safeParse({ email });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  // Адрес без параметров: Supabase сверяет его со списком разрешённых целиком.
  // Что это именно сброс пароля, запоминаем в cookie (для ссылки формата ?code=,
  // которая и так открывается только в этом же браузере).
  (await cookies()).set(FLOW_COOKIE, "recovery", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60,
    path: "/auth",
  });

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/confirm`,
  });
  // Ошибку (в том числе «слишком часто») не раскрываем, но пишем в лог сервера.
  if (error) console.error("[auth] reset password failed", error.status, error.message);

  return { message: "Если такой аккаунт есть, мы отправили письмо со ссылкой для нового пароля.", email };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
