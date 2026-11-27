"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNextPath } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string; email?: string };

const credentialsSchema = z.object({
  email: z.email("Введите корректный email").max(254),
  password: z.string().min(8, "Пароль — минимум 8 символов").max(72, "Пароль слишком длинный"),
});

const signUpSchema = credentialsSchema.extend({
  displayName: z.string().trim().max(80, "Имя слишком длинное").optional(),
});

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const parsed = credentialsSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Не уточняем, что именно не так: email или пароль.
    return { error: "Неверный email или пароль, либо почта ещё не подтверждена.", email };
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

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/confirm`,
      data: parsed.data.displayName ? { display_name: parsed.data.displayName } : undefined,
    },
  });
  if (error) {
    return { error: "Не удалось зарегистрироваться. Попробуйте другой email или пароль.", email };
  }
  // Если подтверждение почты выключено, сессия уже есть.
  if (data.session) redirect("/dashboard");

  return {
    message: "Мы отправили письмо со ссылкой. Откройте его, чтобы подтвердить почту и войти.",
    email,
  };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
