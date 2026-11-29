/**
 * Безопасный путь возврата после входа или подтверждения почты.
 * Разрешены только внутренние адреса: кабинет и страница нового пароля.
 * Внешние адреса, `//host`, `\\host`, `javascript:` и т. п. отбрасываются.
 */
const ALLOWED = /^\/(dashboard(\/[A-Za-z0-9/_-]*)?|reset-password)$/;

export function safeNextPath(next: unknown, fallback = "/dashboard"): string {
  if (typeof next === "string" && ALLOWED.test(next)) return next;
  return fallback;
}
