"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { newPasswordSchema } from "@/lib/validation/password";

export type NewPasswordState = { error?: string; fieldErrors?: Record<string, string> };

export async function updatePassword(_prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const { supabase } = await requireUser();

  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "password")] ??= issue.message;
    return { fieldErrors };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    console.error("[auth] update password failed", error.status, error.message);
    return {
      error:
        error.code === "same_password"
          ? "Новый пароль должен отличаться от старого."
          : "Не удалось сменить пароль. Запросите новую ссылку и попробуйте ещё раз.",
    };
  }
  redirect("/dashboard?password=changed");
}
