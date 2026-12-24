import { PageHeader, Stack } from "@/components/layout";
import { mainActive } from "@/lib/carriers";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { normalizeCommunicator } from "@/lib/communicator";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert, ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { createSignedCardPhotoUrl } from "@/lib/card-photo";
import { parsePublicFields } from "@/lib/card-view";
import { hasNotificationChats } from "@/lib/notify";
import { isUuid } from "@/lib/owner-cards";
import { LoadError } from "../../../load-error";
import { ScanLog } from "../../../scan-log";
import { updateCard } from "../../actions";
import { CardForm, type CardFormInitial } from "../../card-form";
import { DeleteCardButton } from "./delete-card-button";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("Карточка") };
}

export default async function EditCardPage({ params, searchParams }: PageProps<"/dashboard/cards/[id]/edit">) {
  const t = await getOwnerTranslator();
  const { id } = await params;
  const { saved } = await searchParams;
  if (!isUuid(id)) notFound();

  const { supabase, user } = await requireUser();
  const [{ data: card, error }, { data: scans, error: logError }, telegramLinked] = await Promise.all([
    supabase
      .from("cards")
      .select(
        "id, person_name, birth_year, birth_date, photo_path, summary, do_list, dont_list, public_fields, pin_hash, medic_access, seizure_timer_minutes, communicator, weight_kg, medications, rescue_meds, updated_at, is_active, public_code, card_carriers(kind, enabled), medical_flags (type, note, visible_level, position), contacts (name, relation, phone, priority)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("scan_log")
      .select("id, scanned_at, access_level, lat, lng, accuracy_m, contact_called_at, emergency_called_at, seizure_started_at, seizure_overdue_at, seizure_duration_s, via, carrier_kind, carrier_label, user_agent_short")
      .eq("card_id", id)
      .order("scanned_at", { ascending: false })
      .limit(50),
    hasNotificationChats(user.id).catch(() => false),
  ]);

  if (error) throw error;
  // RLS: чужая карточка выглядит как несуществующая.
  if (!card) notFound();

  const publicFields = parsePublicFields(card.public_fields);
  const photoUrl = await createSignedCardPhotoUrl(supabase, card.photo_path, user.id);

  const initial: CardFormInitial = {
    personName: card.person_name,
    birthDate: card.birth_date ?? "",
    birthYear: card.birth_year ? String(card.birth_year) : "",
    photoUrl,
    summary: card.summary,
    doList: card.do_list.join("\n"),
    dontList: card.dont_list.join("\n"),
    showBirthYear: publicFields.birth_year,
    showPhoto: publicFields.photo,
    hasPin: Boolean(card.pin_hash),
    medicAccess: card.medic_access,
    seizureTimer: card.seizure_timer_minutes,
    communicator: normalizeCommunicator(card.communicator),
    weightKg: card.weight_kg != null ? String(card.weight_kg) : "",
    medications: card.medications,
    rescueMeds: card.rescue_meds,
    flags: [...card.medical_flags]
      .sort((a, b) => a.position - b.position)
      .map(({ type, note, visible_level }) => ({ type, note, visible_level })),
    contacts: [...card.contacts]
      .sort((a, b) => a.priority - b.priority)
      .map(({ name, relation, phone }) => ({ name, relation, phone })),
  };
  if (initial.contacts.length === 0) initial.contacts.push({ name: "", relation: "", phone: "" });

  const boundUpdate = updateCard.bind(null, card.id, card.updated_at);

  return (
    <Stack gap="lg" className="editor-page">
      <div>
        <ButtonLink href="/dashboard" variant="ghost" className="min-h-10 px-4 py-1.5 text-sm">{t("← Мои карточки")}</ButtonLink>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <PageHeader title={card.person_name} />
          {mainActive(card) ? (
            <span className="sticker-badge border-success/35 bg-success-soft text-xs text-ink">{t("QR активен")}</span>
          ) : (
            <span className="sticker-badge border-danger/35 bg-danger-soft text-xs text-danger-strong">{card.is_active ? t("Основной QR отключён") : t("Карточка отключена")}</span>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink href={`/dashboard/cards/${card.id}/qr`} variant="secondary" className="min-h-11 px-4 text-sm">{t("QR и печать")}</ButtonLink>
          <ButtonLink href={`/dashboard/cards/${card.id}/ids`} variant="secondary">{t("Наклейки и браслет")}</ButtonLink>
          <ButtonLink href={`/dashboard/cards/${card.id}/family`} variant="secondary">{t("Доступ близких")}</ButtonLink>
          {mainActive(card) ? (
            <ButtonLink
              href={`/c/${card.public_code}`}
              target="_blank"
              variant="ghost"
              className="min-h-11 px-4 text-sm"
            >{t("Посмотреть, как видят по QR ↗")}</ButtonLink>
          ) : null}
        </div>
      </div>

      {saved === "created" ? <Alert tone="success">{t("Карточка создана.")}</Alert> : null}
      {saved === "updated" ? <Alert tone="success">{t("Изменения сохранены.")}</Alert> : null}

      <section aria-labelledby="edit-title" className="sticker-rule pt-8">
        <h2 id="edit-title" className="font-display text-xl text-ink">{t("Данные карточки")}</h2>
        <div className="mt-6">
          <CardForm
            key={card.updated_at}
            action={boundUpdate}
            initial={initial}
            submitLabel={t("Сохранить изменения")}
            telegramLinked={telegramLinked}
          />
        </div>
      </section>

      <section aria-labelledby="log-title">
        <h2 id="log-title" className="font-display text-xl text-ink">{t("Журнал открытий")}</h2>
        <div className="mt-4">
          {logError ? <LoadError>{t("Не удалось загрузить журнал открытий.")}</LoadError> : <ScanLog rows={scans} qrHref={`/dashboard/cards/${card.id}/qr`} />}
        </div>
      </section>

      <section
        aria-labelledby="danger-title"
        className="rounded-2xl border-[1.5px] border-danger/40 bg-danger-soft p-5 sm:p-6"
      >
        <h2 id="danger-title" className="font-display text-xl text-danger-strong">{t("Удалить карточку")}</h2>
        <p className="mt-1.5 text-sm font-medium text-ink">{t("Удалит карточку и журнал навсегда, QR-код перестанет работать.")}</p>
        <div className="mt-4">
          <DeleteCardButton cardId={card.id} />
        </div>
      </section>
    </Stack>
  );
}
