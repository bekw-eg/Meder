import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isValidPublicCode } from "@/lib/codes";
import { CARD_PATH_HEADER, cardPath, UNAVAILABLE } from "@/lib/nfc";
import { readScanSession, SCAN_SESSION_COOKIE, SCAN_SESSION_SECONDS } from "@/lib/scan-session";
import { isLikelyBot } from "@/lib/user-agent";

function contentSecurityPolicy(nonce: string): string {
  const isProd = process.env.NODE_ENV === "production";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProd ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    "connect-src 'self' https://*.supabase.co",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProd ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/**
 * Обновляет сессию Supabase в cookies и не пускает в кабинет без входа.
 * Это только «оптимистичная» проверка: каждая страница кабинета и каждое
 * действие всё равно проверяют пользователя на сервере, а данные защищены RLS.
 *
 * Для публичной карточки выдаёт короткоживущий идентификатор браузера.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  request.headers.delete(CARD_PATH_HEADER);
  const csp = contentSecurityPolicy(Buffer.from(crypto.randomUUID()).toString("base64"));
  function next() {
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", csp);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
    return response;
  }

  if (pathname.startsWith("/c/")) {
    const [, , code, subpath] = pathname.split("/");
    // Такой страницы нет намеренно: её 404 рисует app/not-found.tsx, а этот
    // заголовок говорит ему, что искали карточку, и куда вернуться.
    if (subpath === UNAVAILABLE) {
      request.headers.set(CARD_PATH_HEADER, cardPath(code, request.nextUrl.searchParams.get("src") ?? undefined));
      return next();
    }
    if (subpath || request.method !== "GET" || !isValidPublicCode(code) || isLikelyBot(request.headers.get("user-agent"))) {
      return next();
    }

    const session = readScanSession(request.headers) ?? crypto.randomUUID();
    request.cookies.set(SCAN_SESSION_COOKIE, session);
    const response = next();
    response.cookies.set(SCAN_SESSION_COOKIE, session, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: `/c/${code}`,
      maxAge: SCAN_SESSION_SECONDS,
    });
    return response;
  }

  let response = next();
  if (!/^\/(dashboard|login|auth|reset-password)(\/|$)/.test(pathname)) return response;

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
        response = next();
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);

  // Действия (POST с next-action) проверяют вход сами: перенаправление здесь
  // стёрло бы заполненную форму, если сеанс закончился, пока её заполняли.
  const isAction = request.method === "POST" && request.headers.has("next-action");
  if (!isSignedIn && !isAction && pathname.startsWith("/dashboard")) {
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
  matcher: ["/((?!api/|_next/|.*\\.[^/]+$).*)"],
};
