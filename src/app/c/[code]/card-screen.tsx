import type { CardView } from "@/lib/card-view";
import { FLAG_LABELS, telHref } from "@/lib/card-view";
import { EmergencyNumbers } from "./emergency-numbers";
import { LocationButton } from "./location-button";
import { MedicPanel } from "./medic-panel";
import { PhoneIcon } from "./icons";

export function ageText(birthYear: number | null): string | null {
  if (!birthYear) return null;
  const age = new Date().getFullYear() - birthYear;
  if (age < 0 || age > 130) return `${birthYear} г. р.`;
  return `${birthYear} г. р. (около ${age} ${pluralYears(age)})`;
}

function pluralYears(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "года";
  return "лет";
}

export function CardScreen({
  code,
  view,
  scanId = null,
  ownerPreview = false,
}: {
  code: string;
  view: CardView;
  scanId?: string | null;
  ownerPreview?: boolean;
}) {
  const primary = view.contacts[0];
  const age = ageText(view.birthYear);

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 pb-10 pt-4">
      {ownerPreview ? (
        <p role="status" className="mb-4 rounded-xl border-2 border-brand bg-brand-soft p-3 font-semibold text-brand-strong">
          Предпросмотр: вы владелец карточки. Это открытие не записано в журнал и не
          отправлено в Telegram, поэтому кнопка «Отправить местоположение» скрыта.
        </p>
      ) : null}
      <p className="inline-flex rounded-full bg-danger-soft px-3 py-1 text-sm font-semibold text-danger-strong">
        Экстренная карточка · Meder
      </p>

      <div className="mt-4 flex items-start gap-4">
        {view.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- внешний адрес, без оптимизации
          <img
            src={view.photoUrl}
            alt={`Фото: ${view.personName}`}
            className="size-20 shrink-0 rounded-2xl border border-line object-cover"
          />
        ) : null}
        <div>
          <h1 className="text-3xl font-bold leading-tight">{view.personName}</h1>
          {age ? <p className="mt-1 text-muted">{age}</p> : null}
        </div>
      </div>

      {view.summary ? (
        <p className="mt-4 rounded-2xl bg-warn-soft p-4 text-xl font-semibold leading-snug">
          {view.summary}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {primary ? (
          <a
            href={telHref(primary.phone)}
            className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-danger px-5 text-xl font-bold text-white shadow-sm hover:bg-danger-strong"
          >
            <PhoneIcon />
            <span>
              Позвонить: {primary.name}
              {primary.relation ? ` (${primary.relation})` : ""}
            </span>
          </a>
        ) : (
          <p className="rounded-2xl border-2 border-danger p-4 font-semibold">
            Контакт для связи не указан. Звоните 112.
          </p>
        )}

        <LocationButton code={code} scanId={scanId} />

        <MedicPanel code={code} />
      </div>

      {view.doList.length > 0 ? (
        <section aria-labelledby="do" className="mt-8">
          <h2 id="do" className="text-xl font-bold text-brand-strong">
            Что делать
          </h2>
          <ul className="mt-3 space-y-2">
            {view.doList.map((item) => (
              <li key={item} className="flex gap-3 rounded-xl bg-brand-soft p-3 text-lg">
                <span aria-hidden="true" className="font-bold text-brand-strong">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.dontList.length > 0 ? (
        <section aria-labelledby="dont" className="mt-6">
          <h2 id="dont" className="text-xl font-bold text-danger-strong">
            Чего не делать
          </h2>
          <ul className="mt-3 space-y-2">
            {view.dontList.map((item) => (
              <li key={item} className="flex gap-3 rounded-xl bg-danger-soft p-3 text-lg">
                <span aria-hidden="true" className="font-bold text-danger-strong">
                  ✕
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.flags.length > 0 ? (
        <section aria-labelledby="flags" className="mt-6">
          <h2 id="flags" className="text-xl font-bold">
            Важно знать
          </h2>
          <ul className="mt-3 space-y-2">
            {view.flags.map((flag, i) => (
              <li key={`${flag.type}-${i}`} className="rounded-xl border border-line p-3">
                <p className="font-semibold">{FLAG_LABELS[flag.type]}</p>
                {flag.note ? <p className="text-muted">{flag.note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <EmergencyNumbers />

      <p className="mt-8 text-sm text-muted">
        Эту карточку заполнил родитель или близкий человек. Медицинские данные
        скрыты и доступны медику по коду. Если родитель подключил Telegram, он
        получает сообщение об открытии карточки. Ваше местоположение без вашего
        нажатия и разрешения не передаётся.
      </p>
    </main>
  );
}
