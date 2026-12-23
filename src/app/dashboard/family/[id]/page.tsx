import { notFound } from "next/navigation";
import { ButtonLink, Alert } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { CommunicatorDialog, CommunicatorTrigger } from "@/components/communicator";
import { normalizeCommunicator } from "@/lib/communicator";
import { roleTitles } from "@/lib/family";
import { familyInbox, sharedGuide, sharedEditor } from "@/lib/family-server";
import { getDict, getOwnerTranslator } from "@/lib/i18n/server";
import { isUuid } from "@/lib/owner-cards";
import { formatAstana } from "@/lib/time";
import { CardForm, type CardFormInitial } from "../../cards/card-form";
import { saveFamilyCard } from "../actions";
import { Invitation } from "../invitation";
import { LiveAccess } from "../live-access";

export const metadata = { title: "Meder Family" };

export default async function SharedPage({ params, searchParams }: PageProps<"/dashboard/family/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [{ invites, shared }, t, query, { locale, dict }] = await Promise.all([
    familyInbox(id), getOwnerTranslator(), searchParams, getDict(),
  ]);
  const back = <ButtonLink href="/dashboard" variant="ghost" className="px-0">{t("← Мои карточки")}</ButtonLink>;
  if (!shared.length) return <div className="mx-auto max-w-xl space-y-5">
    {back}
    <h1 className="font-display text-3xl">Meder Family</h1>
    {invites[0] ? <Invitation invite={invites[0]} /> :
      <Alert tone="info">{t("Доступа нет. Проверьте, что вошли с приглашённой почтой и срок ещё не истёк.")}</Alert>}
  </div>;

  const role = shared[0].role;
  const href = "/dashboard/family/" + id;
  if (query.edit === "1" && role === "editor") {
    const grant = await sharedEditor(id);
    if (!grant) notFound();
    const card = grant.cards;
    const initial: CardFormInitial = {
      personName: card.person_name, birthDate: card.birth_date ?? "", birthYear: String(card.birth_year ?? ""),
      summary: card.summary, doList: card.do_list.join("\n"), dontList: card.dont_list.join("\n"),
      photoUrl: null, showBirthYear: false, showPhoto: false, hasPin: false, medicAccess: "pin",
      seizureTimer: card.seizure_timer_minutes, communicator: normalizeCommunicator(card.communicator),
      weightKg: String(card.weight_kg ?? ""), medications: card.medications, rescueMeds: card.rescue_meds,
      flags: card.medical_flags.sort((a,b) => a.position-b.position).map(({ id, type, note, visible_level }) => ({ id, type, note, visible_level })),
      contacts: card.contacts.sort((a,b) => a.priority-b.priority).map(({ name, relation, phone }) => ({ name, relation, phone })),
    };
    if (!initial.contacts.length) initial.contacts.push({ name: "", relation: "", phone: "" });
    return <div className="editor-page space-y-5">
      <ButtonLink href={href} variant="ghost">{t("← К памятке")}</ButtonLink>
      <LiveAccess key={grant.revision} id={id} revision={grant.revision} version={card.updated_at} remaining={null} editing>
        <h1 className="font-display text-3xl wrap-anywhere">{card.person_name}</h1>
        <Alert tone="info">{t("Изменения сразу увидят близкие и те, кто откроет QR. Настройки доступа и фото меняет владелец.")}</Alert>
        <CardForm key={card.updated_at} family telegramLinked={false} initial={initial}
          action={saveFamilyCard.bind(null, id, grant.revision, card.updated_at)} submitLabel={t("Сохранить изменения")} />
      </LiveAccess>
    </div>;
  }

  const grant = await sharedGuide(id, role);
  if (!grant) notFound();
  const card = grant.cards;
  const contact = card.contacts[0];
  const items = normalizeCommunicator(card.communicator);
  const lists = [
    { title: t("Что делать"), lines: card.do_list, style: "bg-brand-soft" },
    { title: t("Чего не делать"), lines: card.dont_list, style: "bg-danger-soft" },
  ].filter(list => list.lines.length);
  return <div className="mx-auto max-w-2xl space-y-5">
    {back}
    <LiveAccess key={grant.revision} id={id} revision={grant.revision} version={card.updated_at}
      remaining={grant.remaining}>
      {query.saved === "1" && <Alert tone="success">{t("Изменения сохранены.")}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-accent-deep">Meder Family · {t(roleTitles[role])}</p>
          <h1 className="font-display text-3xl wrap-anywhere">{card.person_name}</h1>
        </div>
        {role === "editor" && <ButtonLink href={href + "?edit=1"} prefetch={false}><Icon name="pencil" />{t("Изменить карточку")}</ButtonLink>}
      </div>
      {card.summary && <p className="text-lg leading-relaxed font-medium whitespace-pre-line wrap-anywhere">{card.summary}</p>}
      {contact && <a href={"tel:" + contact.phone} className="sticker-btn sticker-btn-primary w-full flex-wrap">
        <span>{[contact.name, contact.relation].filter(Boolean).join(" · ")}</span><span>{contact.phone}</span>
      </a>}
      {card.medical_flags.length > 0 && <ul className="flex flex-wrap gap-2">
        {card.medical_flags.map((f,i) => <li key={i} className="rounded-2xl bg-peach px-4 py-2 wrap-anywhere">
          <strong>{dict.flags[f.type]}</strong>{f.note && " · " + f.note}
        </li>)}
      </ul>}
      {lists.map(list => <section className={"space-y-2 rounded-3xl p-5 " + list.style} key={list.title}>
        <h2 className="font-display text-xl">{list.title}</h2>
        <ul className="list-disc space-y-1 pl-5 wrap-anywhere">{list.lines.map((line,i) => <li key={i}>{line}</li>)}</ul>
      </section>)}
      {!!items.length && <CommunicatorDialog key={items.join()} locale={locale} items={items} labels={dict.communicator} ownerHint={card.summary}>
        <CommunicatorTrigger className="w-full" label={dict.communicator.open} />
      </CommunicatorDialog>}
      <p className="text-sm text-muted">{t("Обновлено · {0} (Астана)", formatAstana(card.updated_at))}</p>
    </LiveAccess>
  </div>;
}
