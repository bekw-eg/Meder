import "server-only";
import { randomUUID } from "node:crypto";
import { siteUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTelegramConfigured } from "@/lib/telegram/api";
import { seal } from "@/lib/telegram/outbox";

export async function queueFamilyReminders() {
  if (!isTelegramConfigured()) return;
  const db = createAdminClient();
  const { data } = await db.rpc("due_family_reviews").throwOnError();
  await Promise.all(data.map(async row => {
    const id = randomUUID();
    const message = row.locale === "kk" ? "Карточканы қайта тексеретін уақыт келді."
      : row.locale === "en" ? "It’s time to check your card again." : "Пора ещё раз проверить карточку.";
    const text = "Meder Check · " + message + "\n" + siteUrl() + "/dashboard/cards/" + row.card_id + "/check";
    await db.rpc("queue_family_review", {
      p_card: row.card_id, p_due: row.due_at, p_chat: row.chat_id,
      p_id: id, p_envelope: seal({ text }, id),
    }).throwOnError();
  }));
}
