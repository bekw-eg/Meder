import { after, NextResponse } from "next/server";
import { z } from "zod";
import { notifySeizure } from "@/lib/notify";
import { loadActiveCard } from "@/lib/public-card";
import { MAX_SEIZURE_SECONDS } from "@/lib/seizure";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TablesUpdate } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";

/**
 * POST /c/[code]/seizure { scanId, event, seconds? } — таймер приступа на
 * карточке (через navigator.sendBeacon). Каждое событие отмечается в открытии
 * карточки один раз; только тогда владельцу уходит уведомление.
 * overdue и end принимаются только после start.
 */
const bodySchema = z.object({
  scanId: z.uuid(),
  event: z.enum(["start", "overdue", "end"]),
  seconds: z.number().int().min(0).max(MAX_SEIZURE_SECONDS).optional(),
});

// Как у звонков и геопозиции: в течение часа после открытия карточки.
const SCAN_TTL_MS = 60 * 60 * 1000;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, ctx: RouteContext<"/c/[code]/seizure">) {
  const { code } = await ctx.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { scanId, event, seconds } = parsed.data;
  if (event === "end" && seconds === undefined) return json({ error: "bad_request" }, 400);

  const loaded = await loadActiveCard(code);
  if (!loaded) return json({ error: "not_found" }, 404);
  const minutes = loaded.seizureMinutes;
  if (minutes === null) return json({ error: "not_available" }, 403);

  const now = new Date().toISOString();
  const patch: TablesUpdate<"scan_log"> =
    event === "start"
      ? { seizure_started_at: now }
      : event === "overdue"
        ? { seizure_overdue_at: now }
        : { seizure_duration_s: seconds };
  const column =
    event === "start" ? "seizure_started_at" : event === "overdue" ? "seizure_overdue_at" : "seizure_duration_s";

  let query = createAdminClient()
    .from("scan_log")
    .update(patch)
    .eq("id", scanId)
    .eq("card_id", loaded.card.id)
    .is(column, null)
    .gte("scanned_at", new Date(Date.now() - SCAN_TTL_MS).toISOString());
  if (event !== "start") query = query.not("seizure_started_at", "is", null);

  const { data: updated, error } = await query.select("id").maybeSingle();
  if (error) return json({ error: "unavailable" }, 503);
  if (!updated) return json({ status: "already_noted" });

  after(() =>
    notifySeizure({
      ownerId: loaded.ownerId,
      personName: loaded.card.person_name,
      event,
      minutes,
      durationS: event === "end" ? seconds : null,
    }),
  );
  return json({ status: "noted" });
}
