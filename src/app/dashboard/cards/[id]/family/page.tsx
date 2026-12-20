import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { isUuid } from "@/lib/owner-cards";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { FamilyManager } from "./manager";

export const metadata = { title: "Meder Family" };

export default async function FamilyPage({ params }: PageProps<"/dashboard/cards/[id]/family">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { user, supabase } = await requireUser();
  const [t, card, members, events, review, profile] = await Promise.all([
    getOwnerTranslator(),
    supabase.from("cards").select("person_name").eq("id", id).maybeSingle().throwOnError(),
    supabase.from("family_members").select("id,revision,label,email,role,hours,deadline,accepted_at")
      .eq("card_id", id).or("deadline.is.null,deadline.gt.now").order("created_at", { ascending: false }).throwOnError(),
    supabase.from("family_events").select("id,label,role,kind,happened_at").eq("card_id", id)
      .order("happened_at", { ascending: false }).limit(30).throwOnError(),
    supabase.from("family_reviews").select("days,due_at,telegram").eq("card_id", id).maybeSingle().throwOnError(),
    supabase.from("profiles").select("telegram_chat_id").eq("id", user.id).maybeSingle().throwOnError(),
  ]);
  if (!card.data) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <ButtonLink href="/dashboard" variant="ghost" className="px-0">{t("← Мои карточки")}</ButtonLink>
      <div className="flex items-center justify-between gap-3 rounded-3xl bg-lilac px-5 py-5 sm:px-7">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl">Meder Family</h1>
          <p className="mt-1 font-semibold wrap-anywhere">{card.data.person_name}</p>
        </div>
        <FamilyPortrait />
      </div>
      <FamilyManager card={id} members={members.data} events={events.data} review={review.data}
        telegram={!!profile.data?.telegram_chat_id} base={siteUrl()} />
    </div>
  );
}

function FamilyPortrait() {
  return (
    <svg viewBox="0 0 154 94" aria-hidden="true" className="w-24 shrink-0 sm:w-36" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">
      <g transform="rotate(-12 40 52)">
        <rect x="5" y="16" width="70" height="70" rx="25" fill="var(--color-peach)" />
        <path d="M28 45v5m20-5v5M31 59q8 9 16 0" fill="none" />
      </g>
      <g transform="rotate(12 114 48)">
        <rect x="78" y="9" width="70" height="70" rx="35" fill="var(--color-brand-soft)" />
        <path d="M98 37q4-6 8 0m12 0q4-6 8 0m-22 10q8 12 16 0" fill="none" />
      </g>
      <rect x="51" y="45" width="54" height="46" rx="20" fill="#fff" />
      <path d="M69 63v3m18-3v3M72 75q6 6 12 0" fill="none" />
      <path d="M75 24C52 10 69 -3 75 8C83 -4 98 11 75 24Z" fill="var(--color-accent)" />
    </svg>
  );
}
