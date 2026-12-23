import { z } from "zod";
import { noStoreJson as json } from "@/lib/http";
import { notifyCall } from "@/lib/notify";
import { loadActiveCard } from "@/lib/public-card";
import { clientKey, hitLimit } from "@/lib/rate-limit";
import { requestScanSession, SCAN_TTL_MS } from "@/lib/scan-session";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /c/[code]/call { scanId, token?, target } — сканирующий нажал «Позвонить»
 * (target: contact) или 103 / 112. Приходит через navigator.sendBeacon, звонок
 * не ждёт ответа. Отметка ставится в его открытии карточки один раз на каждый
 * вид звонка, только тогда владельцу уходит срочное уведомление.
 */
const bodySchema = z.object({
  scanId: z.uuid(),
  token: z.string().max(128).nullish(),
  target: z.enum(["contact", "103", "112"]),
});

// Отметить звонок можно в течение часа после открытия карточки (как геопозицию).

export async function POST(request: Request, ctx: RouteContext<"/c/[code]/call">) {
  const { code } = await ctx.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { scanId, token, target } = parsed.data;
  const sessionHash = requestScanSession(request.headers, code, scanId, token);
  if (!sessionHash) return json({ error: "scan_required" }, 403);

  const loaded = await loadActiveCard(code);
  if (!loaded) return json({ error: "not_found" }, 404);
  const client = clientKey(request.headers);
  if ((await hitLimit("call", loaded.card.id, client)) !== "allowed") {
    return json({ error: "too_many" }, 429);
  }

  const column = target === "contact" ? "contact_called_at" : "emergency_called_at";
  const now = new Date().toISOString();
  const patch = target === "contact" ? { contact_called_at: now } : { emergency_called_at: now };
  const { data: updated, error } = await createAdminClient()
    .from("scan_log")
    .update(patch)
    .eq("id", scanId)
    .eq("card_id", loaded.card.id)
    .eq("carrier_revision", loaded.carrierRevision)
    .eq("scan_session_hash", sessionHash)
    .is(column, null)
    .gte("scanned_at", new Date(Date.now() - SCAN_TTL_MS).toISOString())
    .select("id")
    .maybeSingle();
  if (error) return json({ error: "unavailable" }, 503);
  if (!updated) return json({ status: "already_noted" });

  const primary = [...loaded.contacts].sort((a, b) => a.priority - b.priority)[0];
  await notifyCall({
    cardId: loaded.card.id,
    ownerId: loaded.ownerId,
    personName: loaded.card.person_name,
    target,
    contactName: target === "contact" ? (primary?.name ?? null) : null,
    client,
  });
  return json({ status: "noted" });
}
