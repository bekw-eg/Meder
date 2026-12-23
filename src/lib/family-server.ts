import "server-only";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/owner-cards";
import type { FamilyRole } from "@/lib/family";

// Filter each projection in the same DB statement as the membership check.
// "now" is parsed by Postgres, independently of the device/server timezone.
const valid = "deadline.is.null,deadline.gt.now";

export async function familyInbox(id?: string) {
  const { user } = await requireUser();
  const admin = createAdminClient();
  const pending = admin.from("family_members").select("id,revision,inviter,role,hours,deadline")
    .is("member_id", null).gt("deadline", "now").eq("email", user.email?.toLowerCase() ?? "")
    .order("created_at", { ascending: false });
  const active = admin.from("family_members").select("id,role,deadline,cards(person_name)")
    .eq("member_id", user.id).or(valid).order("accepted_at", { ascending: false });
  if (id) {
    pending.eq("id", id);
    active.eq("id", id);
  }
  const [invites, shared] = await Promise.all([
    user.email_confirmed_at && user.email ? pending.throwOnError() : { data: [] },
    active.throwOnError(),
  ]);
  return { invites: invites.data, shared: shared.data };
}

export async function familyStatus(id: string) {
  if (!isUuid(id)) return null;
  const { user } = await requireUser();
  const { data } = await createAdminClient().from("family_members")
    .select("revision,deadline,role,cards(updated_at)")
    .eq("member_id", user.id).eq("id", id).or(valid).maybeSingle().throwOnError();
  return data;
}

export async function sharedGuide(id: string, role: FamilyRole) {
  const { user } = await requireUser();
  const { data } = await createAdminClient().from("family_members")
    .select("revision,deadline,cards(person_name,summary,do_list,dont_list,updated_at,communicator,contacts(name,relation,phone,priority),medical_flags(type,note,position))")
    .eq("member_id", user.id).eq("id", id).eq("role", role).or(valid)
    .eq("cards.medical_flags.visible_level", "public")
    .order("priority", { referencedTable: "cards.contacts" }).limit(1, { referencedTable: "cards.contacts" })
    .order("position", { referencedTable: "cards.medical_flags" }).maybeSingle().throwOnError();
  return data && { ...data, remaining: data.deadline ? Math.max(0, Date.parse(data.deadline) - Date.now()) : null };
}

export async function sharedEditor(id: string) {
  const { user } = await requireUser();
  const { data } = await createAdminClient().from("family_members")
    .select("revision,cards(person_name,birth_date,birth_year,summary,do_list,dont_list,updated_at,communicator,seizure_timer_minutes,weight_kg,medications,rescue_meds,contacts(name,relation,phone,priority),medical_flags(id,type,note,position,visible_level))")
    .eq("member_id", user.id).eq("id", id).eq("role", "editor").or(valid).maybeSingle().throwOnError();
  return data;
}
