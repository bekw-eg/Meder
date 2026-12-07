import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isValidPublicCode } from "@/lib/codes";
import { readScanSession, SCAN_SESSION_COOKIE, SCAN_SESSION_SECONDS } from "@/lib/scan-session";
import { isLikelyBot } from "@/lib/user-agent";

/**
 * Обновляет сессию Supabase в cookies и не пускает в кабинет без входа.
 * Это только «оптимистичная» проверка: каждая страница кабинета и каждое
 * действие всё равно проверяют пользователя на сервере, а данные защищены RLS.
 *
 * Для публичной карточки выдаёт короткоживущий идентификатор браузера.
 */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/c/")) {
    const code = request.nextUrl.pathname.split("/")[2];
    if (request.method !== "GET" || !isValidPublicCode(code) || isLikelyBot(request.headers.get("user-agent"))) {
      return NextResponse.next();
    }

    const session = readScanSession(request.headers) ?? crypto.randomUUID();
    request.cookies.set(SCAN_SESSION_COOKIE, session);
    const response = NextResponse.next({ request: { headers: request.headers } });
    response.cookies.set(SCAN_SESSION_COOKIE, session, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: `/c/${code}`,
      maxAge: SCAN_SESSION_SECONDS,
    });
    return response;
  }

  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!isSignedIn && pathname.startsWith("/dashboard")) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(loginUrl);
  }

  if (isSignedIn && pathname === "/login") {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    dashboardUrl.search = "";
    return NextResponse.redirect(dashboardUrl);
  }

  return response;
}

export const config = {
  matcher: ["/c/:code", "/dashboard/:path*", "/login", "/auth/:path*", "/reset-password"],
};
