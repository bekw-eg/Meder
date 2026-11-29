import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/safe-path";
import { emailSchema, newPasswordSchema } from "@/lib/validation/password";

describe("безопасный путь возврата", () => {
  it("пропускает кабинет и страницу нового пароля", () => {
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/dashboard/cards/abc-123/edit")).toBe("/dashboard/cards/abc-123/edit");
    expect(safeNextPath("/reset-password")).toBe("/reset-password");
  });

  it("отбрасывает внешние и подозрительные адреса", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "/dashboard/../admin",
      "/dashboard?x=1",
      "/login",
      "",
      null,
      undefined,
      42,
    ]) {
      expect(safeNextPath(bad)).toBe("/dashboard");
    }
  });

  it("использует заданный запасной путь", () => {
    expect(safeNextPath("https://evil.example", "/reset-password")).toBe("/reset-password");
  });
});

describe("новый пароль", () => {
  it("принимает совпадающие пароли длиной от 8 символов", () => {
    expect(newPasswordSchema.safeParse({ password: "correct-horse", confirm: "correct-horse" }).success).toBe(true);
  });

  it("отклоняет короткий, длинный и несовпадающий пароль", () => {
    expect(newPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false);
    const long = "x".repeat(73);
    expect(newPasswordSchema.safeParse({ password: long, confirm: long }).success).toBe(false);
    const res = newPasswordSchema.safeParse({ password: "correct-horse", confirm: "other-horse-1" });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].path).toEqual(["confirm"]);
  });

  it("проверяет email", () => {
    expect(emailSchema.safeParse("parent@example.com").success).toBe(true);
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
  });
});
