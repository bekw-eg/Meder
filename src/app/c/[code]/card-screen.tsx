import { CommunicatorDialog, CommunicatorTrigger } from "@/components/communicator";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ButtonLink, buttonStyles } from "@/components/ui";
import type { CardView, MedicAccessMode } from "@/lib/card-view";
import { telHref } from "@/lib/card-view";
import { fmt } from "@/lib/i18n";
import { birthLine } from "@/lib/i18n/format";
import { getDict } from "@/lib/i18n/server";
import { DemoCallButton } from "./demo-call-button";
import { EmergencyNumbers } from "./emergency-numbers";
import { PhoneIcon, ShieldIcon } from "./icons";
import { QuickMessage } from "./quick-message";
import { smsHref, whatsappHref } from "@/lib/quick-message";
import { TrackedCallLink } from "./tracked-call-link";
import { LocationButton } from "./location-button";
import { MedicPanel } from "./medic-panel";
import { SeizureTimer } from "./seizure-timer";
import type { CommunicatorItem } from "@/lib/communicator";
import { DEFAULT_SEIZURE_MINUTES } from "@/lib/seizure";

export interface CardDemoConfig {
  medicView: CardView;
  bannerTitle: string;
  bannerText: string;
  createCta: string;
  callDemoMessage: string;
  messageDemoMessage: string;
  locationDemoMessage: string;
}

export async function CardScreen({
  code,
  view,
  medicAccess = "pin",
  breakGlassAvailable = true,
  scanId = null,
  locationToken,
  locationUnavailable = false,
  ownerPreview = false,
  missing = false,
  seizureMinutes = null,
  communicator = [],
  demo,
}: {
  code: string;
  view: CardView;
  medicAccess?: MedicAccessMode;
  /** false — экстренный доступ выбран, но уведомления не подключены: кнопки нет. */
  breakGlassAvailable?: boolean;
  scanId?: string | null;
  locationToken?: string | null;
  locationUnavailable?: boolean;
  ownerPreview?: boolean;
  /** Режим «Пропал»: призыв наверху, геопозиция сразу под звонком. */
  missing?: boolean;
  /** Порог таймера приступа; null — кнопки таймера нет. */
  seizureMinutes?: number | null;
  /** Картинки коммуникатора; пусто — кнопки нет. */
  communicator?: readonly CommunicatorItem[];
  demo?: CardDemoConfig;
}) {
  const { locale, dict } = await getDict();
  const t = dict.card;
  const primary = view.contacts[0];
  const age = birthLine(locale, t, view.birthYear, view.birthDate);
  const callLabel = primary
    ? `${fmt(t.call, { name: primary.name })}${primary.relation ? ` (${primary.relation})` : ""}`
    : "";
  const showLocation = Boolean(scanId || demo?.locationDemoMessage || ownerPreview || locationUnavailable);
  const timerMinutes = demo ? DEFAULT_SEIZURE_MINUTES : seizureMinutes;
  const hasCommunicator = communicator.length > 0;
  const messageText = fmt(t.messageText, { name: view.personName });
  const whatsappLink = primary ? whatsappHref(primary.phone, messageText) : null;
  const locationButton = (
    <LocationButton
      code={code}
      scanId={scanId}
      token={locationToken}
      unavailable={locationUnavailable}
      labels={dict.location}
      demoMessage={demo?.locationDemoMessage}
      preview={ownerPreview && !demo}
    />
  );

  const screen = (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 pb-12 pt-5">
      {demo ? (
        <section
          aria-label={demo.bannerTitle}
          className="mb-5 flex flex-col gap-3.5 rounded-2xl border border-rule bg-paper-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-ink">{demo.bannerTitle}</p>
            <p className="mt-1 text-sm font-medium text-ink-2">{demo.bannerText}</p>
          </div>
          <ButtonLink href="/login?mode=signup" variant="primary" className="min-h-11 shrink-0 px-4 py-2 text-sm">
            {demo.createCta}
          </ButtonLink>
        </section>
      ) : null}

      {ownerPreview ? (
        <p
          role="status"
          className="mb-5 rounded-2xl border border-rule bg-paper-2 p-3.5 text-sm font-semibold text-ink sm:text-base"
        >
          {t.previewBanner}
        </p>
      ) : null}

      {missing ? (
        <section
          role="alert"
          aria-labelledby="missing-title"
          className="mb-5 rounded-2xl border-2 border-danger bg-danger-soft p-4 sm:p-5"
        >
          <h2 id="missing-title" className="font-display text-xl text-danger-strong sm:text-2xl">
            {t.missingTitle}
          </h2>
          <p className="mt-1.5 text-base font-semibold text-ink sm:text-lg">{t.missingText}</p>
        </section>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="sticker-badge border-rule bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-2 sm:text-sm">
            <span aria-hidden="true" className="size-2 rounded-full bg-danger" />
            <span>{t.badge}</span>
          </p>
          <a
            href="#medic-panel"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-accent/30 bg-brand-soft px-3 py-1 text-xs font-bold text-accent-deep transition-colors hover:border-accent/55 hover:bg-accent-2 sm:text-sm"
          >
            <ShieldIcon className="size-3.5 shrink-0" />
            <span>{t.medicJump}</span>
          </a>
        </div>
        {!demo ? <LanguageSwitcher /> : null}
      </div>

      {/* 1. Identity & Key Summary Card */}
      <div className="sticker-card mt-5 p-5 sm:p-6">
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
            {age ? <p className="mt-1 text-base font-medium text-muted">{age}</p> : null}
          </div>
        </div>

        {view.summary ? (
          <p className="mt-4 break-words border-t border-rule pt-4 text-lg font-semibold leading-snug text-ink sm:text-xl">
            {view.summary}
          </p>
        ) : null}
      </div>

      {hasCommunicator || primary ? (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {hasCommunicator ? (
            <CommunicatorTrigger label={dict.communicator.assist} className="min-h-12 bg-brand-soft px-3" />
          ) : null}
          {primary ? (
            <a href="#card-contacts" className={`${buttonStyles.secondary} min-h-12 touch-manipulation px-3`}>
              <PhoneIcon className="size-5 shrink-0" />
              <span className="min-w-0 text-balance">{t.contactFamily}</span>
            </a>
          ) : null}
        </div>
      ) : null}

      {/* 2. Single Primary CTA: Call Parent */}
      <div id={primary ? "card-contacts" : undefined} tabIndex={primary ? -1 : undefined} className="mt-5 scroll-mt-5">
        {primary ? (
          demo ? (
            <DemoCallButton label={callLabel} demoMessage={demo.callDemoMessage} />
          ) : (
            <TrackedCallLink
              href={telHref(primary.phone)}
              code={code}
              scanId={scanId}
              target="contact"
              className="sticker-btn sticker-btn-danger min-h-16 w-full px-5 py-3 text-center text-lg font-bold sm:text-xl"
            >
              <PhoneIcon className="size-6 shrink-0" />
              <span className="min-w-0 break-words">{callLabel}</span>
            </TrackedCallLink>
          )
        ) : null}
        {primary ? (
          <QuickMessage
            hint={t.messageHint}
            sms={{
              href: smsHref(primary.phone, messageText),
              label: t.smsButton,
              ariaLabel: fmt(t.smsAriaLabel, { name: primary.name }),
            }}
            whatsapp={
              whatsappLink
                ? {
                    href: whatsappLink,
                    label: t.whatsappButton,
                    ariaLabel: fmt(t.whatsappAriaLabel, { name: primary.name }),
                  }
                : null
            }
            demoMessage={demo?.messageDemoMessage}
          />
        ) : (
          <p className="rounded-2xl border-[1.5px] border-danger/40 bg-danger-soft p-4 font-bold text-danger-strong">
            {t.noContact}
          </p>
        )}
      </div>

      {showLocation && missing ? <div className="mt-5">{locationButton}</div> : null}

      {timerMinutes ? (
        <div className="mt-5">
          <SeizureTimer
            code={code}
            scanId={scanId}
            minutes={timerMinutes}
            labels={dict.seizure}
            demo={Boolean(demo)}
          />
        </div>
      ) : null}

      {/* 3. Critical Action Guidance Immediately Below Primary CTA */}
      {view.doList.length > 0 ? (
        <section aria-labelledby="do" className="mt-6">
          <h2 id="do" className="font-display text-xl text-ink">
            {t.doTitle}
          </h2>
          <ul className="mt-3.5 space-y-2.5">
            {view.doList.map((item) => (
              <li
                key={item}
                className="sticker-card flex items-start gap-3.5 p-4 text-base font-medium text-ink sm:text-lg"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-paper-2 text-xs font-bold text-ink"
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
        <section aria-labelledby="dont" className="mt-6">
          <h2 id="dont" className="font-display text-xl text-ink">
            {t.dontTitle}
          </h2>
          <ul className="mt-3.5 space-y-2.5">
            {view.dontList.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3.5 rounded-2xl border-[1.5px] border-danger/30 bg-danger-soft/35 p-4 text-base font-medium text-ink sm:text-lg"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-danger-soft text-xs font-bold text-danger-strong"
                >
                  ✕
                </span>
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hasCommunicator ? (
        <div className="mt-7">
          <CommunicatorTrigger label={dict.communicator.open} className="min-h-16 w-full px-5 py-3 text-lg sm:text-xl" />
        </div>
      ) : null}

      {/* 4. Secondary Actions & Public Medical Flags */}
      {showLocation && !missing ? <div className="mt-7">{locationButton}</div> : null}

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

      {/* 5. Medic Access Panel & Emergency Service Numbers */}
      <div id="medic-panel" className="mt-7 scroll-mt-5">
        {!demo && medicAccess === "break_glass" && !breakGlassAvailable ? (
          <p className="sticker-card p-4 font-semibold text-ink">{dict.medic.errors.not_available}</p>
        ) : (
          <MedicPanel
            code={code}
            locale={locale}
            labels={dict.medic}
            cardLabels={dict.card}
            flagLabels={dict.flags}
            mode={demo ? "break_glass" : medicAccess}
            demoView={demo?.medicView}
          />
        )}
      </div>

      <EmergencyNumbers code={code} scanId={scanId} />

      <p className="mt-8 text-sm font-medium text-muted">{t.footerNote}</p>
      <p className="mt-2 text-sm font-medium text-muted">{t.disclaimer}</p>
    </main>
  );

  return hasCommunicator ? (
    <CommunicatorDialog key={communicator.join(",")} items={communicator} labels={dict.communicator} ownerHint={view.summary.trim()}>
      {screen}
    </CommunicatorDialog>
  ) : screen;
}
