import { timingSafeEqual } from "node:crypto";
import { noStoreJson } from "@/lib/http";
import { deliverQueuedTelegram } from "@/lib/telegram/outbox";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(secret ? `Bearer ${secret}` : "");
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  if (!secret || expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return noStoreJson({ error: "unauthorized" }, 401);
  }

  try {
    return noStoreJson(await deliverQueuedTelegram());
  } catch {
    console.error("[telegram-outbox] scheduled dispatch failed");
    return noStoreJson({ error: "unavailable" }, 503);
  }
}
