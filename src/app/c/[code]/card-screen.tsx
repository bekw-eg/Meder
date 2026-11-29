import { LanguageSwitcher } from "@/components/language-switcher";
import type { CardView } from "@/lib/card-view";
import { fmt } from "@/lib/i18n";
import { ageLine } from "@/lib/i18n/format";
import { getDict } from "@/lib/i18n/server";
import { telHref } from "@/lib/card-view";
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
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 pb-12 pt-5">
      {ownerPreview ? (
        <p
          role="status"
          className="mb-5 rounded-2xl border-[1.5px] border-success/35 bg-success-soft p-3.5 text-sm font-semibold text-ink sm:text-base"
        >
          {t.previewBanner}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="sticker-badge border-danger/25 bg-danger-soft px-3.5 py-1.5 text-xs font-bold text-danger-strong sm:text-sm">
          {t.badge}
        </p>
        <LanguageSwitcher />
      </div>

      {/* Identity Card */}
      <div className="sticker-card mt-5 p-5">
        <div className="flex items-center gap-4">
          {view.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- внешний адрес, без оптимизации
            <img
              src={view.photoUrl}
              alt={fmt(t.photoAlt, { name: view.personName })}
              className="sticker-diecut-photo size-20 shrink-0 object-cover"
            />
          ) : null}
          <div className="min-w-0">
            <h1 className="font-display break-words text-2xl text-ink sm:text-3xl">{view.personName}</h1>
            {age ? <p className="mt-1.5 text-base font-semibold text-muted">{age}</p> : null}
          </div>
        </div>
      </div>

      {view.summary ? (
        <p className="mt-4 break-words rounded-2xl border-[1.5px] border-amber-300/70 bg-warn-soft p-5 text-lg font-semibold leading-snug text-ink shadow-xs sm:text-xl">
          {view.summary}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3.5">
        {primary ? (
          <a
            href={telHref(primary.phone)}
            className="sticker-btn sticker-btn-danger min-h-16 w-full px-5 py-3 text-center text-lg font-bold sm:text-xl"
          >
            <PhoneIcon className="size-6 shrink-0" />
            <span className="min-w-0 break-words">
              {fmt(t.call, { name: primary.name })}
              {primary.relation ? ` (${primary.relation})` : ""}
            </span>
          </a>
        ) : (
          <p className="rounded-2xl border-[1.5px] border-danger/40 bg-danger-soft p-4 font-bold text-danger-strong">
            {t.noContact}
          </p>
        )}

        <LocationButton code={code} scanId={scanId} labels={dict.location} />

        <MedicPanel code={code} labels={dict.medic} flagLabels={dict.flags} />
      </div>

      {view.doList.length > 0 ? (
        <section aria-labelledby="do" className="mt-8">
          <h2 id="do" className="font-display text-xl text-ink">
            {t.doTitle}
          </h2>
          <ul className="mt-3.5 space-y-3">
            {view.doList.map((item) => (
              <li
                key={item}
                className="sticker-card flex items-start gap-3.5 p-4 text-base font-medium text-ink sm:text-lg"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-sm font-bold text-white"
                >
                  ✓
                </span>
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.dontList.length > 0 ? (
        <section aria-labelledby="dont" className="mt-7">
          <h2 id="dont" className="font-display text-xl text-danger-strong">
            {t.dontTitle}
          </h2>
          <ul className="mt-3.5 space-y-3">
            {view.dontList.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3.5 rounded-2xl border-[1.5px] border-danger/35 bg-danger-soft p-4 text-base font-medium text-ink shadow-xs sm:text-lg"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-danger text-sm font-bold text-white"
                >
                  ✕
                </span>
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.flags.length > 0 ? (
        <section aria-labelledby="flags" className="mt-7">
          <h2 id="flags" className="font-display text-xl text-ink">
            {t.flagsTitle}
          </h2>
          <ul className="mt-3.5 space-y-3">
            {view.flags.map((flag, i) => (
              <li key={`${flag.type}-${i}`} className="sticker-card p-4">
                <p className="font-bold text-ink">{dict.flags[flag.type]}</p>
                {flag.note ? <p className="mt-1 break-words text-ink-2">{flag.note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <EmergencyNumbers />

      <p className="mt-8 text-sm font-medium text-muted">{t.footerNote}</p>
    </main>
  );
}
