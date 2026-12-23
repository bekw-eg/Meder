import "server-only";
import { z } from "zod";
import { after } from "next/server";
import { noStoreJson } from "@/lib/http";
import { siteUrl } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/i18n";
import { loadActiveCard } from "@/lib/public-card";
import { clientKey, hitLimit, hitLimitStrict, refundLimit, type LimitName } from "@/lib/rate-limit";
import { readLocationScanToken } from "@/lib/scan-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { isTelegramConfigured } from "@/lib/telegram/api";
import { escapeHtml } from "@/lib/telegram/messages";
import { buildTelegramBatch, deliverQueuedTelegram, scheduleTelegram } from "@/lib/telegram/outbox";
import { uniqueChats } from "@/lib/telegram/recipients";
import { formatAstana } from "@/lib/time";
import { rescueMap, type RescueGeo, type RescueIncident } from "@/lib/rescue";

const message = {
  key: z.string().regex(/^[0-9a-f]{32}$/),
  text: z.string().max(240).transform(v => v.replace(/[\s\p{Cc}\p{Cf}]+/gu, " ").trim()).pipe(z.string().min(1)),
};
const geo = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100000).nullable(),
});
const reply = z.strictObject({ action: z.literal("reply"), id: z.uuid(), ...message });
const visitor = z.strictObject({
  scan: z.uuid(), token: z.string().max(128),
  command: z.discriminatedUnion("action", [
    z.strictObject({ action: z.literal("read") }),
    z.strictObject({ action: z.literal("start"), ...message, geo: geo.optional() }),
    reply,
  ]),
});
const family = z.union([reply, z.strictObject({ action: z.enum(["ack", "leave", "close"]), id: z.uuid() })]);

export async function rescueBody(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" ||
    Number(request.headers.get("content-length")) > 4096) return null;
  return request.json().catch(() => null);
}

// Explicit projection for both participants. No scan credentials, retry keys,
// contact identifiers or recipient counts in the response.
type Stored = Omit<RescueIncident, "queued" | "geo" | "messages"> & {
  geo: Json; messages: Json; notified_count: number;
};
function present(row: Stored): RescueIncident {
  return {
    id: row.id, started_at: row.started_at, expires_at: row.expires_at,
    acknowledged_at: row.acknowledged_at, leaving_at: row.leaving_at, closed_at: row.closed_at,
    queued: row.notified_count > 0, geo: row.geo as RescueGeo | null,
    messages: (row.messages as RescueIncident["messages"]).map(({ side, text, at }) => ({ side, text, at })),
  };
}

export function rescueNotification(locale: Locale, name: string, text: string, point: RescueGeo | undefined, id: string) {
  const words = {
    ru: ["Человек рядом просит связаться", "Сообщение и место не проверены", "Открыть в кабинете владельца"],
    kk: ["Жанындағы адам байланысуды сұрайды", "Хабар мен орын тексерілмеген", "Иесінің кабинетінде ашу"],
    en: ["Someone nearby is asking you to get in touch", "Message and location are unverified", "Open in the owner's dashboard"],
  }[locale];
  const link = new URL("/dashboard", siteUrl());
  link.searchParams.set("rescue", id);
  link.hash = "rescue";
  return [
    `🆘 <b>Meder Rescue · ${escapeHtml(name)}</b>`,
    `${words[0]} · ${formatAstana(new Date())} (UTC+5)`,
    words[1],
    `<pre>${escapeHtml(text)}</pre>`,
    point ? rescueMap(point) : "",
    `<a href="${link.href}">${words[2]}</a>`,
  ].filter(Boolean).join("\n");
}

/** Одно предупреждение, когда потолок уведомлений о чатах исчерпан. */
export function rescueFloodNotice(locale: Locale, name: string) {
  const words = {
    ru: ["слишком много обращений за полчаса. Новые обращения видны в кабинете, но уведомления о них приостановлены примерно на 30 минут",
      "Проверьте обращения в кабинете"],
    kk: ["жарты сағат ішінде өтініш тым көп. Жаңа өтініштер кабинетте көрінеді, бірақ олар туралы хабарландырулар шамамен 30 минутқа тоқтатылды",
      "Өтініштерді кабинетте тексеріңіз"],
    en: ["too many requests in half an hour. New requests appear in the dashboard, but alerts about them are paused for about 30 minutes",
      "Check the requests in the dashboard"],
  }[locale];
  const link = new URL("/dashboard", siteUrl());
  link.hash = "rescue";
  return `⚠️ <b>Meder Rescue · ${escapeHtml(name)}</b>: ${words[0]}.\n<a href="${link.href}">${words[1]}</a>`;
}

async function startBatch(code: string, text: string, point?: RescueGeo) {
  const loaded = await loadActiveCard(code);
  if (!loaded) return null;
  const admin = createAdminClient();
  const [{ data: profile }, { data: others }] = await Promise.all([
    admin.from("profiles").select("telegram_chat_id,notification_locale").eq("id", loaded.ownerId).single().throwOnError(),
    admin.from("telegram_recipients").select("chat_id").eq("owner_id", loaded.ownerId)
      .order("rescue_priority", { ascending: false, nullsFirst: false }).order("created_at").order("id").throwOnError(),
  ]);
  const recipients = isTelegramConfigured() ? uniqueChats([profile.telegram_chat_id, ...others.map(r => r.chat_id)]) : [];
  const language = isLocale(profile.notification_locale) ? profile.notification_locale : "ru";
  const id = crypto.randomUUID();
  const body = rescueNotification(language, loaded.card.person_name, text, point, id);
  const { jobs } = buildTelegramBatch(loaded.card.id, recipients, { text: body });
  return { id, jobs, cardId: loaded.card.id, recipients, flood: rescueFloodNotice(language, loaded.card.person_name) };
}

export function rescueError(error: string) {
  const status = error === "invalid" ? 400 : error === "scan" ? 403 :
    error === "limit" || error === "wait" ? 429 :
    error === "closed" || error === "expired" || error === "exists" ? 409 : 503;
  return noStoreJson({ error }, status);
}

type Outcome = { error?: string; incident?: Stored };

async function execute(actor: Json, input: Json, jobs: Json = []) {
  const { data } = await createAdminClient().rpc("rescue_command", {
    p_actor: actor, p_input: input, p_jobs: jobs,
  }).throwOnError();
  return data as Outcome;
}

function respond(result: Outcome) {
  if (result.error) return rescueError(result.error);
  const incident = result.incident ? present(result.incident) : null;
  if (incident?.queued && !incident.acknowledged_at && !incident.closed_at) {
    // Polling gives prompt escalation while the visitor is here. The scheduled
    // outbox worker also picks up due jobs when both browsers are closed.
    after(async () => {
      try { await deliverQueuedTelegram(incident.id); }
      catch { console.error("[rescue] queue dispatch failed"); }
    });
  }
  return noStoreJson({ incident });
}

async function command(actor: Json, input: Json) {
  return respond(await execute(actor, input));
}

/**
 * Новый чат. Попытка остаётся списанной, только если чат действительно создан:
 * повтор после обрыва связи, сбой базы и отказ её возвращают.
 * Чужие обращения не закрывают чат для следующего человека. Сверх потолка
 * уведомлений он открывается без Telegram, а семья получает одно предупреждение.
 */
async function startRescue(actor: Json, code: string, input: { text: string; geo?: RescueGeo; key: string; action: "start" }, client: string) {
  // Чат уже есть: это повтор (база узнаёт его по ключу) или вторая вкладка.
  const existing = await execute(actor, { action: "read" });
  if (existing.error) return rescueError(existing.error);
  if (existing.incident) return command(actor, input);

  const batch = await startBatch(code, input.text, input.geo);
  if (!batch) return rescueError("scan");
  const charged: Array<[LimitName, ...string[]]> = [];
  const refund = () => Promise.all(charged.map(([name, ...parts]) => refundLimit(name, ...parts)));

  const limits: typeof charged = [["rescue", batch.cardId, client], ["rescueCard", batch.cardId]];
  for (const [name, ...parts] of limits) {
    const limit = await hitLimitStrict(name, ...parts);
    if (limit !== "allowed") {
      await refund();
      return rescueError(limit === "error" ? "unavailable" : "limit");
    }
    charged.push([name, ...parts]);
  }
  const alerts = batch.jobs.length ? await hitLimit("rescueAlerts", batch.cardId) : "allowed";
  // Попытки дальше первой сверх потолка счётчик не записывает: возвращать нечего.
  if (batch.jobs.length && alerts !== "limited") charged.push(["rescueAlerts", batch.cardId]);

  let result: Outcome;
  try {
    result = await execute(actor, { ...input, id: batch.id }, alerts === "allowed" ? batch.jobs : []);
  } catch (error) {
    await refund();
    throw error;
  }
  // Другой id — параллельный запрос с тем же ключом успел раньше.
  if (result.incident?.id !== batch.id) await refund();
  else if (alerts === "first_over") {
    await scheduleTelegram(batch.cardId, batch.recipients, { text: batch.flood })
      .catch(() => console.error("[rescue] could not queue flood notice"));
  }
  return respond(result);
}

export async function visitorRescue(request: Request, code: string) {
  const parsed = visitor.safeParse(await rescueBody(request));
  if (!parsed.success) return rescueError("invalid");
  const { scan, token, command: input } = parsed.data;
  const session = readLocationScanToken(code, scan, token);
  if (!session) return rescueError("scan");
  const actor = { session, code, scan };
  if (input.action !== "start") return command(actor, input);
  return startRescue(actor, code, input, clientKey(request.headers));
}

export async function familyRescue(request: Request) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return noStoreJson({ error: "unauthorized" }, 401);
  if (request.method === "POST") {
    const parsed = family.safeParse(await rescueBody(request));
    if (!parsed.success) return rescueError("invalid");
    return command({ owner: user.id }, parsed.data);
  }
  const { data } = await client.from("rescue_incidents")
    .select("id,started_at,expires_at,acknowledged_at,leaving_at,closed_at,notified_count,geo,messages,cards!inner(person_name)")
    .order("started_at", { ascending: false }).throwOnError();
  return noStoreJson({ incidents: data.map(row => ({ ...present(row), person: row.cards.person_name })) });
}
