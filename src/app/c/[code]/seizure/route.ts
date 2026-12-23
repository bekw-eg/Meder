import { z } from "zod";
import { noStoreJson as json } from "@/lib/http";
import { notifySeizure } from "@/lib/notify";
import { loadActiveCard } from "@/lib/public-card";
import { clientKey, hitLimit } from "@/lib/rate-limit";
import { requestScanSession, SCAN_TTL_MS } from "@/lib/scan-session";
import { MAX_SEIZURE_SECONDS } from "@/lib/seizure";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TablesUpdate } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";

/**
 * POST /c/[code]/seizure { scanId, token?, event, seconds? } — таймер приступа на
 * карточке (через navigator.sendBeacon). Каждое событие отмечается в открытии
 * карточки один раз; только тогда владельцу уходит уведомление.
 * overdue и end принимаются только после start.
 *
 * Повторный приступ в том же открытии: новый start принимается, если прошлый
 * закончился или начался больше минуты назад, и сбрасывает overdue и end.
 * Чаще раза в минуту start не уведомляет — защита от спама по scanId.
 */
const bodySchema = z.object({
  scanId: z.uuid(),
  token: z.string().max(128).nullish(),
  event: z.enum(["start", "overdue", "end"]),
  seconds: z.number().int().min(0).max(MAX_SEIZURE_SECONDS).optional(),
});

// Как у звонков и геопозиции: в течение часа после открытия карточки.
// Не завершённый приступ можно перезапустить не раньше чем через минуту.
const RESTART_AFTER_MS = 60 * 1000;

export async function POST(request: Request, ctx: RouteContext<"/c/[code]/seizure">) {
  const { code } = await ctx.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { scanId, token, event, seconds } = parsed.data;
  if (event === "end" && seconds === undefined) return json({ error: "bad_request" }, 400);
  const sessionHash = requestScanSession(request.headers, code, scanId, token);
  if (!sessionHash) return json({ error: "scan_required" }, 403);

  const loaded = await loadActiveCard(code);
  if (!loaded) return json({ error: "not_found" }, 404);
  const minutes = loaded.seizureMinutes;
  if (minutes === null) return json({ error: "not_available" }, 403);
  const client = clientKey(request.headers);
  if ((await hitLimit("seizure", loaded.card.id, client)) !== "allowed") {
    return json({ error: "too_many" }, 429);
  }

  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const patch: TablesUpdate<"scan_log"> =
    event === "start"
      ? { seizure_started_at: now, seizure_overdue_at: null, seizure_duration_s: null }
      : event === "overdue"
        ? { seizure_overdue_at: now }
        : { seizure_duration_s: seconds };

  let query = createAdminClient()
    .from("scan_log")
    .update(patch)
    .eq("id", scanId)
    .eq("card_id", loaded.card.id)
    .eq("carrier_revision", loaded.carrierRevision)
    .eq("scan_session_hash", sessionHash)
    .gte("scanned_at", new Date(nowMs - SCAN_TTL_MS).toISOString());
  if (event === "start") {
    const restartBefore = new Date(nowMs - RESTART_AFTER_MS).toISOString();
    query = query.or(
      `seizure_started_at.is.null,seizure_duration_s.not.is.null,seizure_started_at.lt."${restartBefore}"`,
    );
  } else {
    const column = event === "overdue" ? "seizure_overdue_at" : "seizure_duration_s";
    query = query.is(column, null).not("seizure_started_at", "is", null);
  }

  const { data: updated, error } = await query.select("id").maybeSingle();
  if (error) return json({ error: "unavailable" }, 503);
  if (!updated) return json({ status: "already_noted" });

  await notifySeizure({
    cardId: loaded.card.id,
    ownerId: loaded.ownerId,
    personName: loaded.card.person_name,
    event,
    minutes,
    durationS: event === "end" ? seconds : null,
    client,
  });
  return json({ status: "noted" });
}
