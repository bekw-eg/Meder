import { z } from "zod";

/** Правила пароля совпадают с настройкой Supabase (минимум 8 символов, максимум 72 для bcrypt). */
export const passwordSchema = z
  .string()
  .min(8, "Пароль — минимум 8 символов")
  .max(72, "Пароль слишком длинный (до 72 символов)");

export const emailSchema = z.email("Введите корректный email").max(254);

export const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Пароли не совпадают", path: ["confirm"] });
