import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";

/**
 * Ссылки из писем Supabase: подтверждение почты и сброс пароля.
 * Поддерживает оба формата: ?code=... (PKCE) и ?token_hash=...&type=...
 * (наш шаблон письма; работает и в другом браузере).
 * ?next= — куда перейти после успеха (только внутренние адреса).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  }

  // Сброс пароля: ссылка с type=recovery или cookie, поставленная при запросе письма.
  const isRecovery = type === "recovery" || request.cookies.get("meder_flow")?.value === "recovery";
  const next = safeNextPath(searchParams.get("next"), isRecovery ? "/reset-password" : "/dashboard");

  const target = request.nextUrl.clone();
  target.search = "";
  target.pathname = ok ? next : "/login";
  if (!ok) target.searchParams.set("error", isRecovery ? "reset" : "confirm");

  const response = NextResponse.redirect(target);
  if (request.cookies.has("meder_flow")) response.cookies.delete({ name: "meder_flow", path: "/auth" });
  return response;
}
