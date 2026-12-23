"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { loadCheck } from "@/lib/meder-check";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTestMessage } from "../../../telegram/actions";

export type CheckAction = "start" | "confirmScan" | "send" | "received" | "missed" | "skip" | "restart";

export async function advanceCheck(id: string, token: string, action: CheckAction) {
  const check = await loadCheck(id);
  if (!check || check.view.token !== token) return "stale";
  const { view, previous, run, fingerprint } = check;
  const db = createAdminClient();
  const table = db.from("card_checks");
  const revision = randomUUID();
  const now = new Date().toISOString();
  // The owner was verified by loadCheck. Match the revision too so another tab
  // cannot overwrite a newer check or confirm an earlier Telegram attempt.
  async function save() {
    if (action === "start" && view.ready && !run) {
      const values = { card_id: id, fingerprint, revision, started_at: now,
        scanned_at: null, completed_at: null, telegram: "pending" };
      return previous
        ? table.update(values).eq("card_id", id).eq("revision", previous.revision).select("revision").single()
        : table.insert(values).select("revision").single();
    }
    if (!run) return null;
    if (action === "restart") return table.delete().eq("card_id", id).eq("revision", run.revision).select("revision").single();
    if (action === "confirmScan" && view.step === 2 && view.scan) {
      return table.update({ revision, scanned_at: view.scan }).eq("card_id", id).eq("revision", run.revision).select("revision").single();
    }
    if (view.step !== 3) return null;
    let telegram: string;
    let current = run.revision;
    if (action === "send" && view.linked) {
      // Claim the step before sending, so a second tab cannot send another test.
      current = randomUUID();
      const claimed = await db.from("card_checks").update({ revision: current })
        .eq("card_id", id).eq("revision", run.revision).select("revision").single();
      if (claimed.error) return claimed;
      telegram = (await sendTestMessage()).result === "sent" ? "sent" : "failed";
    } else if ((action === "received" || action === "missed") && run.telegram === "sent") {
      telegram = action;
    } else if (action === "skip" && !view.linked && !view.emergency) {
      telegram = "skipped";
    } else return null;
    const completed_at = telegram === "received" || telegram === "skipped" ? now : null;
    return table.update({ revision, fingerprint, telegram, completed_at }).eq("card_id", id).eq("revision", current).select("revision").single();
  }
  const result = await save();
  if (!result || result.error) return "error";
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/cards/${id}/check`);
  return "ok";
}
