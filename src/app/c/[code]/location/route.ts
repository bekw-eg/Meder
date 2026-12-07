import { z } from "zod";
import { noStoreJson as json } from "@/lib/http";
import { notifyLocation } from "@/lib/notify";
import { loadActiveCard } from "@/lib/public-card";
import { clientKey, hitLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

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
  const accuracy = parsed.data.accuracy ?? null;

  const loaded = await loadActiveCard(code);
  if (!loaded) return json({ error: "not_found" }, 404);

  // Лимит с одного клиента и общий по карточке. Раньше был только общий —
  // пять фальшивых отправок блокировали настоящего нашедшего.
  const client = clientKey(request.headers);
  if ((await hitLimit("location", loaded.card.id, client)) !== "allowed") return json({ error: "too_many" }, 429);
  if ((await hitLimit("locationCard", loaded.card.id)) !== "allowed") return json({ error: "too_many" }, 429);

  const admin = createAdminClient();
  const now = Date.now();

  // Только своё недавнее открытие и только один раз.
  const { data: updated, error } = await admin
    .from("scan_log")
    .update({ lat, lng, accuracy_m: accuracy })
    .eq("id", scanId)
    .eq("card_id", loaded.card.id)
    .is("lat", null)
    .gte("scanned_at", new Date(now - SCAN_TTL_MS).toISOString())
    .select("id")
    .maybeSingle();
  if (error) return json({ error: "unavailable" }, 503);
  if (!updated) return json({ error: "already_sent" }, 409);

  const delivery = await notifyLocation({
    cardId: loaded.card.id,
    ownerId: loaded.ownerId,
    personName: loaded.card.person_name,
    lat,
    lng,
    accuracyM: accuracy,
  });

  return json({ delivery });
}
