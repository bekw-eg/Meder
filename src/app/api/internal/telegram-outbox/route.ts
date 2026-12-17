import { timingSafeEqual } from "node:crypto";
import { noStoreJson } from "@/lib/http";
import { hitLimit } from "@/lib/rate-limit";
import { sendMessage } from "@/lib/telegram/api";
import { outboxAlertMessage } from "@/lib/telegram/messages";
import { deliverQueuedTelegram, isOutboxHealthy, outboxHealth } from "@/lib/telegram/outbox";
import { deliverTeamOutbox } from "@/lib/telegram/team-outbox";

export const dynamic = "force-dynamic";

/**
 * GET /api/internal/telegram-outbox — повторная отправка очереди (GitHub Actions
 * раз в 5 минут) и проверка её состояния. healthy: false — очередь стоит
 * дольше 15 минут или за час были недоставленные уведомления по нашей вине.
 * Тогда планировщик помечает запуск красным, а команде (TELEGRAM_ALERT_CHAT_ID)
 * уходит не больше одного предупреждения в час.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(secret ? `Bearer ${secret}` : "");
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  if (!secret || expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return noStoreJson({ error: "unauthorized" }, 401);
  }

  try {
    const delivery = await deliverQueuedTelegram();
    // Сообщения команде о браслетах: сбой их очереди не должен ронять
    // повторы уведомлений родителям.
    const team = await deliverTeamOutbox().catch(() => {
      console.error("[telegram-outbox] team dispatch failed");
      return { attempted: 0, delivered: 0, failed: true };
    });
    const health = await outboxHealth();
    const healthy = isOutboxHealthy(health);
    if (!healthy) {
      console.error("[telegram-outbox] unhealthy", JSON.stringify(health));
      await alertTeam(health);
    }
    return noStoreJson({ ...delivery, team, health, healthy });
  } catch {
    console.error("[telegram-outbox] scheduled dispatch failed");
    return noStoreJson({ error: "unavailable" }, 503);
  }
}

async function alertTeam(health: Awaited<ReturnType<typeof outboxHealth>>): Promise<void> {
  const chatId = Number(process.env.TELEGRAM_ALERT_CHAT_ID);
  if (!Number.isSafeInteger(chatId) || chatId === 0) return;
  // Лимит на 1 в час: без него красная очередь слала бы сообщение каждые 5 минут.
  if ((await hitLimit("teamAlert", "outbox")) !== "allowed") return;
  await sendMessage(chatId, outboxAlertMessage(health, new Date()));
}
