"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { CarrierOperation } from "@/lib/carriers";

const input = z.object({
  card: z.uuid(),
  op: z.enum(["create", "enable", "disable", "rename", "reissue", "delete"]),
  id: z.uuid().optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
  label: z.string().max(80).transform(v => v.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim())
    .pipe(z.string().min(1).max(40)).optional(),
});

export async function manageCarrier(values: {
  card: string; op: CarrierOperation; id?: string; updatedAt?: string; label?: string;
}) {
  const parsed = input.safeParse(values);
  if (!parsed.success) return { error: "invalid" } as const;
  const { card, op, id, updatedAt, label } = parsed.data;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("manage_carrier", {
    p_card: card, p_op: op, p_id: id, p_updated_at: updatedAt, p_label: label,
  });
  const path = `/dashboard/cards/${card}`;
  if (error || !data) {
    if (error?.code === "23505") return { error: "duplicate" } as const;
    if (error?.code === "P0002") {
      revalidatePath(path + "/ids");
      return { error: "stale" } as const;
    }
    return { error: "failed" } as const;
  }
  for (const page of ["/dashboard", path + "/ids", path + "/qr", path + "/check", path + "/edit"]) {
    revalidatePath(page);
  }
  return { id: data } as const;
}
