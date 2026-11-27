import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { parsePublicFields } from "@/lib/card-view";
import { ScanLog } from "../../../scan-log";
import { updateCard } from "../../actions";
import { CardForm, type CardFormInitial } from "../../card-form";
import { DeleteCardButton } from "./delete-card-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Карточка" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditCardPage({ params, searchParams }: PageProps<"/dashboard/cards/[id]/edit">) {
  const { id } = await params;
  const { saved } = await searchParams;
  if (!UUID.test(id)) notFound();

  const { supabase } = await requireUser();
  const [{ data: card }, { data: scans }] = await Promise.all([
    supabase
      .from("cards")
      .select(
        "id, person_name, birth_year, summary, do_list, dont_list, public_fields, pin_hash, is_active, public_code, medical_flags (type, note, visible_level, position), contacts (name, relation, phone, priority)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("scan_log")
      .select("id, scanned_at, access_level, lat, lng, accuracy_m, user_agent_short")
      .eq("card_id", id)
      .order("scanned_at", { ascending: false })
      .limit(50),
  ]);

  // RLS: чужая карточка выглядит как несуществующая.
  if (!card) notFound();

  const initial: CardFormInitial = {
    personName: card.person_name,
    birthYear: card.birth_year ? String(card.birth_year) : "",
    summary: card.summary,
    doList: card.do_list.join("\n"),
    dontList: card.dont_list.join("\n"),
    showBirthYear: parsePublicFields(card.public_fields).birth_year,
    hasPin: Boolean(card.pin_hash),
    flags: [...card.medical_flags]
      .sort((a, b) => a.position - b.position)
      .map(({ type, note, visible_level }) => ({ type, note, visible_level })),
    contacts: [...card.contacts]
      .sort((a, b) => a.priority - b.priority)
      .map(({ name, relation, phone }) => ({ name, relation, phone })),
  };
  if (initial.contacts.length === 0) initial.contacts.push({ name: "", relation: "", phone: "" });

  const boundUpdate = updateCard.bind(null, card.id);

  return (
    <div className="space-y-10">
      <div>
        <Link href="/dashboard" className="font-semibold text-brand-strong underline-offset-4 hover:underline">
          ← Мои карточки
        </Link>
        <h1 className="mt-4 text-2xl font-bold">{card.person_name}</h1>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <Link
            href={`/dashboard/cards/${card.id}/qr`}
            className="font-semibold text-brand-strong underline underline-offset-4"
          >
            QR, печать, перевыпуск
          </Link>
          {card.is_active ? (
            <Link
              href={`/c/${card.public_code}`}
              target="_blank"
              className="font-semibold text-brand-strong underline underline-offset-4"
            >
              Посмотреть, как видят по QR ↗
            </Link>
          ) : (
            <span className="font-semibold text-danger-strong">QR отключён — по коду карточка не открывается.</span>
          )}
        </div>
      </div>

      {saved === "created" ? <Alert tone="success">Карточка создана.</Alert> : null}
      {saved === "updated" ? <Alert tone="success">Изменения сохранены.</Alert> : null}

      <section aria-labelledby="log-title">
        <h2 id="log-title" className="text-xl font-bold">
          Журнал открытий
        </h2>
        <p className="mt-1 text-muted">Последние 50 открытий этой карточки.</p>
        <div className="mt-4">
          <ScanLog rows={scans ?? []} />
        </div>
      </section>

      <section aria-labelledby="edit-title">
        <h2 id="edit-title" className="text-xl font-bold">
          Данные карточки
        </h2>
        <div className="mt-6">
          <CardForm action={boundUpdate} initial={initial} submitLabel="Сохранить изменения" />
        </div>
      </section>

      <section aria-labelledby="danger-title" className="rounded-2xl border-2 border-danger p-5">
        <h2 id="danger-title" className="text-xl font-bold text-danger-strong">
          Удалить карточку
        </h2>
        <p className="mt-1">
          Карточка, контакты, метки и журнал будут удалены навсегда. QR-код перестанет
          работать.
        </p>
        <div className="mt-4">
          <DeleteCardButton cardId={card.id} />
        </div>
      </section>
    </div>
  );
}
