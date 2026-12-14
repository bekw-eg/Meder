"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { publicSupabaseEnv, siteUrl } from "@/lib/env";
import { emailSchema, newPasswordSchema } from "@/lib/validation/password";

export type ProfileState = { error?: string; message?: string };

export async function updateProfileName(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const { supabase, user } = await requireUser();
  const parsed = z.string().trim().max(80, "Имя слишком длинное").safeParse(form.get("displayName"));
  if (!parsed.success) return { error: "Имя слишком длинное" };

  const { data, error } = await supabase.from("profiles")
    .update({ display_name: parsed.data || null })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Не удалось сохранить имя. Попробуйте ещё раз." };

  revalidatePath("/dashboard/account");
  return { message: "Имя сохранено." };
}

export async function changeAccountEmail(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const { supabase, user } = await requireUser();
  const email = emailSchema.safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { error: "Введите корректный email" };
  if (email.data.toLowerCase() === user.email?.toLowerCase()) {
    return { error: "Укажите email, который отличается от текущего." };
  }

  const { data, error } = await supabase.auth.updateUser(
    { email: email.data },
    { emailRedirectTo: `${siteUrl()}/auth/confirm` },
  );
  if (error?.code === "email_exists" || error?.code === "user_already_exists") {
    return { error: "Эта почта уже используется." };
  }
  if (error?.status === 429) return { error: "Слишком много запросов. Попробуйте позже." };
  if (error) return { error: "Не удалось запросить смену почты. Попробуйте ещё раз." };

  revalidatePath("/dashboard/account");
  if (data.user.email?.toLowerCase() === email.data.toLowerCase()) {
    return { message: "Почта изменена." };
  }
  (await cookies()).set("meder_flow", "email_change", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60,
    path: "/auth",
  });
  return { message: "Запрос отправлен. Проверьте текущую и новую почту." };
}

export async function changeAccountPassword(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const { supabase, user } = await requireUser();
  const current = z.string().min(1).max(72).safeParse(form.get("currentPassword"));
  if (!current.success) return { error: "Введите текущий пароль." };
  const parsed = newPasswordSchema.safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!user.email) return { error: "Не удалось сменить пароль. Попробуйте ещё раз." };

  // Проверяем пароль в отдельной сессии: updateUser учитывает current_password
  // только с включённой проверкой в Auth. Активную сессию владельца не заменяем.
  const { url, anonKey } = publicSupabaseEnv();
  const verifier = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error: verificationError } = await verifier.auth.signInWithPassword({
    email: user.email,
    password: current.data,
  });
  if (verificationError?.status === 429) return { error: "Слишком много запросов. Попробуйте позже." };
  if (verificationError?.code === "invalid_credentials") return { error: "Текущий пароль неверный." };
  if (verificationError || !data.session || data.user.id !== user.id) {
    return { error: "Не удалось проверить текущий пароль. Попробуйте ещё раз." };
  }
  await verifier.auth.signOut({ scope: "local" });

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password, current_password: current.data });
  if (error?.code === "same_password") return { error: "Новый пароль должен отличаться от старого." };
  if (error?.code === "current_password_mismatch") return { error: "Текущий пароль неверный." };
  if (error?.code === "reauthentication_needed") return { error: "Войдите заново, чтобы сменить пароль." };
  if (error) return { error: "Не удалось сменить пароль. Попробуйте ещё раз." };
  return { message: "Пароль изменён." };
}
