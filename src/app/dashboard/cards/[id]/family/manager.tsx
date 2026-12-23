"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, ButtonLink, Field, inputStyles } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { formatAstana } from "@/lib/time";
import { eventNames, intervals, permissions, roles, roleTitles, shifts,
  type FamilyEvent, type FamilyReview, type FamilyRole, type Member } from "@/lib/family";
import { useFamilyCommand } from "../../../family/use-family-command";

const panel = "sticker-card space-y-4 p-4 sm:p-6";
const title = "font-display text-xl";
const icon = { viewer: "eye", editor: "pencil", sitter: "clock" } as const;

export function FamilyManager({ card, members, events, review, telegram, base }: {
  card: string; members: Member[]; events: FamilyEvent[]; review: FamilyReview | null; telegram: boolean; base: string;
}) {
  const t = useOwnerTranslator();
  const router = useRouter();
  const [open, setOpen] = useState("");
  const [notice, setNotice] = useState("");
  function toggle(id: string) {
    setOpen(open === id ? "" : id);
    setNotice("");
  }
  function finish(message: string) {
    setNotice(message);
    setOpen("");
  }

  useEffect(() => {
    if (!members.length) return;
    function refresh() {
      if (!document.hidden) router.refresh();
    }
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [members.length, router]);

  return <>
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={title}>{t("Доступ к карточке")}</h2>
        <Button onClick={() => toggle("new")} aria-expanded={open === "new"} variant={open === "new" ? "secondary" : "primary"}>
          <Icon name={open === "new" ? "close" : "plus"} />{t(open === "new" ? "Закрыть" : "Пригласить")}
        </Button>
      </div>
      <p className="text-sm text-muted">{t("Только вы управляете доступом, фото, ПИН-кодом, QR и уведомлениями. Журнал открытий и переписка Rescue остаются у вас.")}</p>
      {notice && <Alert tone="success">{t(notice)}</Alert>}
      {open === "new" && <GrantForm card={card} finish={finish} />}
      {!members.length && !open && <div className="space-y-3 rounded-2xl bg-paper p-4">
        {roles.map(role => <div key={role} className="flex gap-3">
          <Icon name={icon[role]} className="mt-1 size-5 shrink-0 text-accent-deep" />
          <div><h3 className="font-bold">{t(roleTitles[role])}</h3>
            <p className="text-sm text-muted">{t(permissions[role])}</p></div>
        </div>)}
      </div>}
      {members.map(m => <article key={m.revision} className="space-y-3 border-t border-rule pt-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft"><Icon name={icon[m.role]} /></span>
          <div className="min-w-0 flex-1 wrap-anywhere">
            <h3 className="font-bold">{m.label}</h3>
            <p className="text-sm text-muted">{m.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={`rounded-full px-3 py-1 font-bold ${m.accepted_at ? "bg-brand-soft" : "bg-peach"}`}>
            {t(m.accepted_at ? "Есть доступ" : "Ждём ответа")}
          </span>
          <span>{t(roleTitles[m.role])}{m.hours && " · " + t("{0} ч", m.hours)}</span>
          {m.deadline && <span className="text-muted">{t("До {0} (Астана)", formatAstana(m.deadline))}</span>}
        </div>
        {!m.accepted_at && <CopyLink url={base + "/dashboard/family/" + m.id} />}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" aria-expanded={open === m.id} onClick={() => toggle(m.id)}>
            {t(open === m.id ? "Закрыть" : "Изменить права")}
          </Button>
          <Revoke member={m} finish={finish} />
        </div>
        {open === m.id && <GrantForm card={card} member={m} finish={finish} />}
      </article>)}
    </section>
    <Review card={card} review={review} linked={telegram} />
    {!!events.length && <details className={panel}>
      <summary className="cursor-pointer font-bold">{t("История доступа и правок")}</summary>
      <p className="text-sm text-muted">{t("Последние 30 событий за 90 дней. Время Астаны.")}</p>
      <ol className="divide-y divide-rule">
        {events.map(event => <li key={event.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-sm">
          <div className="min-w-0 wrap-anywhere"><strong>{t(eventNames[event.kind])}</strong>
            <p>{event.label} · {t(roleTitles[event.role])}</p></div>
          <time className="text-muted" dateTime={event.happened_at}>{formatAstana(event.happened_at)}</time>
        </li>)}
      </ol>
    </details>}
  </>;
}

function GrantForm({ card, member, finish }: { card: string; member?: Member; finish: (message: string) => void }) {
  const t = useOwnerTranslator();
  const [role, setRole] = useState<FamilyRole>(member?.role ?? "viewer");
  const [hours, setHours] = useState(member?.hours ?? 8);
  const { pending, send, error } = useFamilyCommand();
  const id = useId();
  return <form className="space-y-4 rounded-2xl bg-paper p-4" onSubmit={event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const grant = { role, hours };
    if (member) {
      send({ action: "change", id: member.id, revision: member.revision, grant }, () => finish("Права изменены."));
    } else {
      send({ action: "invite", id: card, grant, email: String(fields.get("email")).trim(),
        label: String(fields.get("label")).trim() }, () => finish("Приглашение уже в кабинете получателя. Можете передать ссылку лично."));
    }
  }}>
    {!member && <div className="grid gap-3 sm:grid-cols-2">
      <Field id={id+"label"} label={t("Имя для вас")}>
        <input id={id+"label"} className={inputStyles} name="label" maxLength={40} required placeholder={t("Например, бабушка")} />
      </Field>
      <Field id={id+"email"} label={t("Почта получателя")}>
        <input id={id+"email"} className={inputStyles} type="email" name="email" autoComplete="off" required maxLength={254} placeholder="name@example.com" />
      </Field>
    </div>}
    <fieldset>
      <legend className="mb-2 text-sm font-bold">{t("Кому открываете доступ")}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {roles.map(r => <label key={r} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-bold has-checked:border-accent has-checked:bg-brand-soft">
          <input name="role" type="radio" checked={role === r} onChange={() => setRole(r)} className="size-4 shrink-0" />
          {t(roleTitles[r])}
        </label>)}
      </div>
      <p className="mt-2 text-sm">{t(permissions[role])}</p>
    </fieldset>
    {role === "sitter" ? <Field id={id+"hours"} label={t("Длительность смены")}
      hint={t(member?.accepted_at ? "Новый отсчёт начнётся после сохранения." : "Отсчёт начнётся после принятия приглашения.")}>
      <select id={id+"hours"} className={inputStyles} value={hours} onChange={e => setHours(+e.target.value)}>
        {shifts.map(h => <option key={h} value={h}>{t("{0} ч", h)}</option>)}
      </select>
    </Field> : <p className="text-sm font-semibold">{t("Доступ без ограничения по времени.")}</p>}
    {!member && <p className="text-sm text-muted">{t("Получатель увидит вашу почту и приглашение в Meder. На принятие есть 48 часов. Письмо не отправляется.")}</p>}
    {error && <Alert>{t(error)}</Alert>}
    <Button type="submit" disabled={pending} className="w-full">{t(member ? "Сохранить права" : "Создать приглашение")}</Button>
  </form>;
}

function CopyLink({ url }: { url: string }) {
  const t = useOwnerTranslator();
  const [state, setState] = useState("");
  return <div>
    <button className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-bold text-accent-deep underline underline-offset-4" onClick={async () => {
      try {
        await navigator.clipboard.writeText(url);
        setState("copied");
      } catch {
        setState("manual");
      }
    }}><Icon name="send" />{t(state === "copied" ? "Скопировано" : "Скопировать приглашение")}</button>
    {state === "manual" && <input className={inputStyles} aria-label={t("Ссылка на приглашение")} readOnly value={url} onFocus={e => e.target.select()} />}
  </div>;
}

function Revoke({ member, finish }: { member: Member; finish: (message: string) => void }) {
  const t = useOwnerTranslator();
  const { send, pending, error } = useFamilyCommand();
  return <>
    <Button variant="dangerOutline" disabled={pending} onClick={() => {
      if (window.confirm(t("Закрыть доступ для «{0}»? Для возврата понадобится новое приглашение. Сохранённые копии и снимки экрана у человека останутся.", member.label))) {
        send({ action: "revoke", id: member.id, revision: member.revision }, () => finish("Доступ закрыт."));
      }
    }}>{t(member.accepted_at ? "Отозвать доступ" : "Отменить приглашение")}</Button>
    {error && <Alert>{t(error)}</Alert>}
  </>;
}

function Review({ card, review, linked }: { card: string; review: FamilyReview | null; linked: boolean }) {
  const t = useOwnerTranslator();
  const { send, pending, error } = useFamilyCommand();
  const [days, setDays] = useState(review?.days ?? 0);
  const [telegram, setTelegram] = useState(!!review?.telegram && linked);
  const [saved, setSaved] = useState(false);
  return <section id="review" className={panel + " scroll-mt-5"}>
    <h2 className={title}>{t("Повторная проверка")}</h2>
    <p className="text-sm text-muted">{t("После прохождения Meder Check отсчёт начнётся заново. Напоминание появится в кабинете.")}</p>
    {review && <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brand-soft p-3">
      <strong className="text-sm">{t("Следующая проверка · {0} (Астана)", formatAstana(review.due_at))}</strong>
      <ButtonLink className="text-sm" variant="secondary" href={"/dashboard/cards/" + card + "/check"}>Meder Check <Icon name="right" /></ButtonLink>
    </div>}
    <Field id="check-interval" label={t("Как часто напоминать")}>
      <select id="check-interval" className={inputStyles} value={days} onChange={e => { setDays(+e.target.value); setSaved(false); }}>
        {intervals.map(n => <option value={n} key={n}>{n ? t("Каждые {0} дней", n) : t("Не напоминать")}</option>)}
      </select>
    </Field>
    {days > 0 && (linked ? <label className="flex items-center gap-3 text-sm font-bold">
      <input type="checkbox" checked={telegram} onChange={e => { setTelegram(e.target.checked); setSaved(false); }} className="size-5 shrink-0" />
      {t("Также напомнить мне в Telegram")}
    </label> : <ButtonLink variant="ghost" href="/dashboard/telegram">{t("Подключить Telegram")}</ButtonLink>)}
    {error ? <Alert>{t(error)}</Alert> : saved && <Alert tone="success">{t(days ? "Напоминание настроено." : "Напоминание выключено.")}</Alert>}
    <Button variant="secondary" disabled={pending} onClick={() => send({ action: "review", id: card, days, telegram: !!days && telegram }, () => setSaved(true))}>
      {t("Сохранить напоминание")}
    </Button>
  </section>;
}
