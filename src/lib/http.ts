import { NextResponse } from "next/server";

/** JSON-ответ без кэширования для API-маршрутов экстренной карточки. */
export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
