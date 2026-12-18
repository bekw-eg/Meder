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
  const flow = request.cookies.get("meder_flow")?.value;
  const isEmailChange = type === "email_change" || (!type && flow === "email_change");
  const target = request.nextUrl.clone();
  target.search = "";

  if (isEmailChange && !code && !tokenHash && searchParams.get("message") ===
    "Confirmation link accepted. Please proceed to confirm link sent to the other email") {
    target.pathname = "/dashboard/account";
    target.searchParams.set("emailChange", "pending");
    return NextResponse.redirect(target);
  }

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
  const isRecovery = type === "recovery" || (!type && flow === "recovery");
  const fallback = isRecovery ? "/reset-password" : isEmailChange ? "/dashboard/account" : "/dashboard";
  const google = !type && flow?.startsWith("google:");
  const next = safeNextPath(google ? flow?.slice("google:".length) : searchParams.get("next"), fallback);

  target.pathname = ok ? next : isEmailChange ? "/dashboard/account" : "/login";
  if (isEmailChange) target.searchParams.set("emailChange", ok ? "updated" : "error");
  else if (!ok) {
    target.searchParams.set("error", google ? "google" : isRecovery ? "reset" : "confirm");
    if (google) target.searchParams.set("next", next);
  }

  const response = NextResponse.redirect(target);
  if (request.cookies.has("meder_flow")) response.cookies.delete({ name: "meder_flow", path: "/auth" });
  return response;
}
