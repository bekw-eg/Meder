import { timingSafeEqual } from "node:crypto";
import { noStoreJson } from "@/lib/http";
import { sweepOrphanPhotos } from "@/lib/card-photo";
import { createAdminClient } from "@/lib/supabase/admin";
import { queueFamilyReminders } from "@/lib/family-reminders";
import { hitLimit, refundLimit } from "@/lib/rate-limit";
import { sendMessage } from "@/lib/telegram/api";
import { outboxAlertMessage, teamOutboxAlertMessage } from "@/lib/telegram/messages";
import { deliverQueuedTelegram, isOutboxHealthy, outboxHealth } from "@/lib/telegram/outbox";
import { deliverTeamOutbox, teamOutboxHealth } from "@/lib/telegram/team-outbox";
import { telegramIconUrl } from "@/lib/telegram/icons";

export const dynamic = "force-dynamic";

/**
 * GET /api/internal/telegram-outbox — повторная отправка очереди через Supabase Cron
 * и резервный запуск из GitHub Actions. healthy: false — очередь стоит
 * дольше 15 минут или за час были недоставленные уведомления по нашей вине.
 * Тогда планировщик помечает запуск красным, а команде (TELEGRAM_ALERT_CHAT_ID)
 * уходит не больше одного предупреждения в час.
 *
 * Очередь сообщений команде о браслетах (team_outbox) проверяется так же и
 * входит в общий healthy. Её сбой не мешает повторам уведомлений родителям.
 * Если бот удалён из чата команды, предупреждение туда тоже не дойдёт — тогда
 * тревогу присылает healthchecks.io по красному запуску.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(secret ? `Bearer ${secret}` : "");
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const fallback = !!secret && expected.length === received.length && timingSafeEqual(expected, received);

  try {
    if (!fallback) {
      const ticket = request.headers.get("x-meder-tick") ?? "";
      if (!/^[0-9a-f]{64}$/.test(ticket)) return noStoreJson({ error: "unauthorized" }, 401);
      const { data, error } = await createAdminClient().rpc("claim_telegram_tick", { p_ticket: ticket });
      if (error) throw new Error("scheduler unavailable");
      if (!data) return noStoreJson({ error: "unauthorized" }, 401);
    }
    const remindersOk = await queueFamilyReminders().then(() => true).catch(() => {
      console.error("[telegram-outbox] family reminders failed");
      return false;
    });
    const delivery = await deliverQueuedTelegram();
    // Сообщения команде о браслетах: сбой их очереди не должен ронять
    // повторы уведомлений родителям.
    const team = await deliverTeamOutbox().catch(() => {
      console.error("[telegram-outbox] team dispatch failed");
      return { attempted: 0, delivered: 0, failed: true };
    });
    const health = await outboxHealth();
    const teamHealth = await teamOutboxHealth().catch(() => {
      console.error("[telegram-outbox] team health failed");
      return null;
    });
    const parentsHealthy = isOutboxHealthy(health);
    // Не смогли разобрать или проверить очередь команды — это тоже сбой.
    const teamHealthy = !("failed" in team) && teamHealth !== null && isOutboxHealthy(teamHealth);
    if (!parentsHealthy) {
      console.error("[telegram-outbox] unhealthy", JSON.stringify(health));
      await alertTeam(health);
    }
    if (!teamHealthy) {
      console.error("[telegram-outbox] team queue unhealthy", JSON.stringify(teamHealth));
      await alertTeamQueue(teamHealth);
    }
    // Забытые файлы фото. Тревоги уже ушли, а сбой уборки не делает очередь
    // нездоровой: следующий запуск повторит её.
    const photosRemoved = await sweepOrphanPhotos().catch(() => {
      console.error("[telegram-outbox] photo cleanup failed");
      return null;
    });
    const monitor = fallback && request.headers.get("x-meder-monitor") === "1";
    const schedulerOk = !monitor || (await createAdminClient().rpc("telegram_tick_healthy")).data === true;
    return noStoreJson({ ...delivery, team, health, teamHealth, photosRemoved, ...(monitor && { schedulerOk }),
      healthy: parentsHealthy && teamHealthy && remindersOk && schedulerOk });
  } catch {
    console.error("[telegram-outbox] scheduled dispatch failed");
    return noStoreJson({ error: "unavailable" }, 503);
  }
}

function alertChatId(): number | null {
  const chatId = Number(process.env.TELEGRAM_ALERT_CHAT_ID);
  return Number.isSafeInteger(chatId) && chatId !== 0 ? chatId : null;
}

async function alertTeam(health: Awaited<ReturnType<typeof outboxHealth>>): Promise<void> {
  const chatId = alertChatId();
  if (chatId === null) return;
  // Лимит на 1 в час: без него красная очередь слала бы сообщение каждые 5 минут.
  if ((await hitLimit("teamAlert", "outbox")) !== "allowed") return;
  // Не дошло — не считаем: иначе при сбое Telegram команда узнала бы о нём через час.
  if (!(await sendMessage(chatId, outboxAlertMessage(health, new Date())))) await refundLimit("teamAlert", "outbox");
}

/** Предупреждение о застрявшей очереди команды; свой лимит — раз в час. */
async function alertTeamQueue(health: Awaited<ReturnType<typeof teamOutboxHealth>> | null): Promise<void> {
  const chatId = alertChatId();
  if (chatId === null) return;
  if ((await hitLimit("teamAlert", "team-outbox")) !== "allowed") return;
  const image = telegramIconUrl("team-alert");
  if (!(await sendMessage(chatId, teamOutboxAlertMessage(health, new Date()), image ? { image } : {}))) {
    await refundLimit("teamAlert", "team-outbox");
  }
}
