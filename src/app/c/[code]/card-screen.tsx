import { LanguageSwitcher } from "@/components/language-switcher";
import type { CardView } from "@/lib/card-view";
import { telHref } from "@/lib/card-view";
import { fmt } from "@/lib/i18n";
import { ageLine } from "@/lib/i18n/format";
import { getDict } from "@/lib/i18n/server";
import { EmergencyNumbers } from "./emergency-numbers";
import { LocationButton } from "./location-button";
import { MedicPanel } from "./medic-panel";
import { PhoneIcon } from "./icons";

export async function CardScreen({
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
  const { dict } = await getDict();
  const t = dict.card;
  const primary = view.contacts[0];
  const age = ageLine(t, view.birthYear);

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 pb-10 pt-4">
      {ownerPreview ? (
        <p role="status" className="mb-4 rounded-xl border-2 border-brand bg-brand-soft p-3 font-semibold text-brand-strong">
          {t.previewBanner}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex rounded-full bg-danger-soft px-3 py-1 text-sm font-semibold text-danger-strong">
          {t.badge}
        </p>
        <LanguageSwitcher />
      </div>

      <div className="mt-4 flex items-start gap-4">
        {view.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- внешний адрес, без оптимизации
          <img
            src={view.photoUrl}
            alt={fmt(t.photoAlt, { name: view.personName })}
            className="size-20 shrink-0 rounded-2xl border border-line object-cover"
          />
        ) : null}
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-bold leading-tight">{view.personName}</h1>
          {age ? <p className="mt-1 text-muted">{age}</p> : null}
        </div>
      </div>

      {view.summary ? (
        <p className="mt-4 break-words rounded-2xl bg-warn-soft p-4 text-xl font-semibold leading-snug">
          {view.summary}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {primary ? (
          <a
            href={telHref(primary.phone)}
            className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-danger px-5 py-2 text-xl font-bold text-white shadow-sm hover:bg-danger-strong"
          >
            <PhoneIcon className="size-6 shrink-0" />
            <span>
              {fmt(t.call, { name: primary.name })}
              {primary.relation ? ` (${primary.relation})` : ""}
            </span>
          </a>
        ) : (
          <p className="rounded-2xl border-2 border-danger p-4 font-semibold">{t.noContact}</p>
        )}

        <LocationButton code={code} scanId={scanId} labels={dict.location} />

        <MedicPanel code={code} labels={dict.medic} flagLabels={dict.flags} />
      </div>

      {view.doList.length > 0 ? (
        <section aria-labelledby="do" className="mt-8">
          <h2 id="do" className="text-xl font-bold text-brand-strong">
            {t.doTitle}
          </h2>
          <ul className="mt-3 space-y-2">
            {view.doList.map((item) => (
              <li key={item} className="flex gap-3 rounded-xl bg-brand-soft p-3 text-lg">
                <span aria-hidden="true" className="font-bold text-brand-strong">
                  ✓
                </span>
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.dontList.length > 0 ? (
        <section aria-labelledby="dont" className="mt-6">
          <h2 id="dont" className="text-xl font-bold text-danger-strong">
            {t.dontTitle}
          </h2>
          <ul className="mt-3 space-y-2">
            {view.dontList.map((item) => (
              <li key={item} className="flex gap-3 rounded-xl bg-danger-soft p-3 text-lg">
                <span aria-hidden="true" className="font-bold text-danger-strong">
                  ✕
                </span>
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.flags.length > 0 ? (
        <section aria-labelledby="flags" className="mt-6">
          <h2 id="flags" className="text-xl font-bold">
            {t.flagsTitle}
          </h2>
          <ul className="mt-3 space-y-2">
            {view.flags.map((flag, i) => (
              <li key={`${flag.type}-${i}`} className="rounded-xl border border-line p-3">
                <p className="font-semibold">{dict.flags[flag.type]}</p>
                {flag.note ? <p className="break-words text-muted">{flag.note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <EmergencyNumbers />

      <p className="mt-8 text-sm text-muted">{t.footerNote}</p>
    </main>
  );
}
