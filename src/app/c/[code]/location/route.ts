import { z } from "zod";
import { noStoreJson as json } from "@/lib/http";
import { prepareLocationNotification } from "@/lib/notify";
import { loadActiveCard } from "@/lib/public-card";
import { clientKey, hitLimit, refundLimit, type LimitName } from "@/lib/rate-limit";
import { scanSessionHash } from "@/lib/scan-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { deliverQueuedTelegram } from "@/lib/telegram/outbox";

export const dynamic = "force-dynamic";

/**
 * POST /c/[code]/location — сканирующий САМ нажал кнопку и разрешил
 * геолокацию в браузере. Координаты привязываются к его открытию карточки
 * (scanId) и отправляются владельцу в Telegram один раз.
 */
const bodySchema = z.object({
  scanId: z.uuid(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100_000).nullable().optional(),
});

// Отправить координаты можно в течение часа после открытия карточки.
const SCAN_TTL_MS = 60 * 60 * 1000;

export async function POST(request: Request, ctx: RouteContext<"/c/[code]/location">) {
  const { code } = await ctx.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { scanId, lat, lng } = parsed.data;
  const sessionHash = scanSessionHash(request.headers);
  if (!sessionHash) return json({ error: "scan_required" }, 403);
  const accuracy = parsed.data.accuracy ?? null;

  const loaded = await loadActiveCard(code);
  if (!loaded) return json({ error: "not_found" }, 404);

  // Лимит с одного клиента и общий по карточке. Раньше был только общий —
  // пять фальшивых отправок блокировали настоящего нашедшего.
  const client = clientKey(request.headers);
  if ((await hitLimit("location", loaded.card.id, client)) !== "allowed") return json({ error: "too_many" }, 429);

  // Попытки, списанные до записи. Если запись не удалась по вине сервера (503),
  // они возвращаются: повтор нашедшего не должен упираться в 429 из-за нашего сбоя.
  const charged: Array<[LimitName, ...string[]]> = [["location", loaded.card.id, client]];
  const unavailable = async () => {
    await Promise.all(charged.map(([name, ...parts]) => refundLimit(name, ...parts)));
    return json({ error: "unavailable" }, 503);
  };

  const admin = createAdminClient();
  const { data: scan, error: scanError } = await admin
    .from("scan_log")
    .select("lat")
    .eq("id", scanId)
    .eq("card_id", loaded.card.id)
    .eq("scan_session_hash", sessionHash)
    .gte("scanned_at", new Date(Date.now() - SCAN_TTL_MS).toISOString())
    .maybeSingle();
  if (scanError) return unavailable();
  if (!scan) return json({ error: "scan_required" }, 403);
  if (scan.lat !== null) return json({ error: "already_sent" }, 409);
  if ((await hitLimit("locationCard", loaded.card.id)) !== "allowed") return json({ error: "too_many" }, 429);
  charged.push(["locationCard", loaded.card.id]);

  const prepared = await prepareLocationNotification({
    cardId: loaded.card.id,
    ownerId: loaded.ownerId,
    personName: loaded.card.person_name,
    lat,
    lng,
    accuracyM: accuracy,
  }).catch(() => {
    console.error("[location] could not prepare notification");
    return null;
  });
  if (!prepared) return unavailable();
  // Задания собраны только если потолок срочных уведомлений разрешил отправку.
  if ("jobs" in prepared) charged.push(["urgentCard", loaded.card.id]);

  const { data: saved, error } = await admin.rpc("save_scan_location", {
    p_scan_id: scanId,
    p_card_id: loaded.card.id,
    p_session_hash: sessionHash,
    p_lat: lat,
    p_lng: lng,
    p_accuracy_m: accuracy ?? undefined,
    p_jobs: "jobs" in prepared ? prepared.jobs : [],
  });
  if (error) {
    console.error("[location] could not save location", error.code);
    return unavailable();
  }
  if (saved === "already_sent") return json({ error: "already_sent" }, 409);
  if (saved !== "saved") return json({ error: "scan_required" }, 403);
  if ("delivery" in prepared) return json({ delivery: prepared.delivery });

  const result = await deliverQueuedTelegram(prepared.batchId).catch(() => {
    console.error("[location] first attempt to dispatch queued notification failed");
    return null;
  });
  return json({ delivery: result?.delivered ? "delivered" : "queued" });
}
