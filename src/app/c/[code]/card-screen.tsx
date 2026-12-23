import { Container, Stack, StickyActionBar } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import { Icon } from "@/components/ui/icon";
import { Portrait } from "@/components/ui/illustrations";
import { Logo } from "@/components/brand";
import { CommunicatorDialog, CommunicatorTrigger } from "@/components/communicator";
import { RescueVisitor } from "@/components/rescue/visitor";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ButtonLink } from "@/components/ui";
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

  const initial = Array.from(view.personName)[0];
  const screen = (
    <Container as="main" size="small" id="main" className="help-screen">
      <Stack gap="sm">
        {demo ? (
          <Card as="section" variant="tinted" aria-label={demo.bannerTitle} className="demo-note">
            <div><strong>{demo.bannerTitle}</strong><p>{demo.bannerText}</p></div>
            <a href="#medic-panel" className="sticker-btn sticker-btn-ghost">{t.medicJump}</a>
            <ButtonLink href="/login?mode=signup">{demo.createCta}</ButtonLink>
          </Card>
        ) : (
          <div className="help-top">
            <Logo variant="icon" />
            <span className="sr-only">{t.badge}</span>
            <a href="#medic-panel"><ShieldIcon className="size-5 shrink-0" />{t.medicJump}</a>
            <LanguageSwitcher />
          </div>
        )}
        {ownerPreview && <p role="status" className="preview-note">{t.previewBanner}</p>}
        {missing && (
          <section role="alert" aria-labelledby="missing-title" className="missing-note">
            <h2 id="missing-title" className="font-display">{t.missingTitle}</h2>
            <p>{t.missingText}</p>
          </section>
        )}
        <Card variant="feature" className="identity">
          <div className="flex items-center gap-3">
            {view.photoUrl ? (
              <span role="img" aria-label={fmt(t.photoAlt, { name: view.personName })}
                className="identity-initial font-display relative overflow-hidden">
                {initial}
                {/* eslint-disable-next-line @next/next/no-img-element -- подписанный адрес из карточки */}
                <img src={view.photoUrl} alt="" width="80" height="80" className="absolute inset-0 size-full object-cover" />
              </span>
            ) : demo ? (
              <span className="size-16 shrink-0"><Portrait /></span>
            ) : (
              <span aria-hidden className="identity-initial font-display">{initial}</span>
            )}
            <div className="min-w-0">
              <h1 className="font-display">{view.personName}</h1>
              {age && <p className="mt-1 text-sm font-medium text-ink-2">{age}</p>}
            </div>
          </div>
          {view.summary && <p className="help-summary">{view.summary}</p>}
        </Card>
        {(hasCommunicator || primary) && (
          <div className="help-tools">
            {hasCommunicator && <CommunicatorTrigger label={dict.communicator.assist} className="assist" />}
            {primary && <a href="#card-contacts"><PhoneIcon className="size-5 shrink-0" />{t.contactFamily}</a>}
          </div>
        )}
        {!primary && <p className="missing-note font-bold">{t.noContact}</p>}
        {timerMinutes ? (
          <div className="timer-box">
            <SeizureTimer code={code} scanId={scanId} token={locationToken} minutes={timerMinutes} labels={dict.seizure}
              demo={Boolean(demo)} />
          </div>
        ) : null}
        <RescueVisitor key={code} code={code} scan={scanId} token={locationToken ?? null} locale={locale}
          demo={Boolean(demo || ownerPreview)} />
        {([["do", t.doTitle, view.doList], ["dont", t.dontTitle, view.dontList]] as const).map(
          ([id, title, items]) => items.length > 0 && (
            <Card key={id} as="section" aria-labelledby={id} className={`guidance guidance-${id}`}>
              <h2 id={id} className="font-display">{title}</h2>
              <ul>{items.map((item, i) => (
                <li key={i}>
                  <Icon name={id === "do" ? "check" : "close"} className="size-6" />
                  <span>{item}</span>
                </li>
              ))}</ul>
            </Card>
          ),
        )}
        {primary && (
          <Card id="card-contacts" tabIndex={-1} className="help-messages">
            <p className="font-display text-lg">{primary.name}{primary.relation && ` · ${primary.relation}`}</p>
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
          </Card>
        )}
        {hasCommunicator && <CommunicatorTrigger label={dict.communicator.open} className="w-full" />}
        {view.flags.length > 0 && (
          <Card as="section" aria-labelledby="flags" className="guidance">
            <h2 id="flags" className="font-display">{t.flagsTitle}</h2>
            <ul>{view.flags.map((flag, i) => (
              <li key={i}><div>
                <strong>{dict.flags[flag.type]}</strong>
                {flag.note && <p className="text-ink-2">{flag.note}</p>}
              </div></li>
            ))}</ul>
          </Card>
        )}
        <div id="medic-panel" tabIndex={-1}>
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
        <EmergencyNumbers code={code} scanId={scanId} token={locationToken} />
        <div className="help-notes"><p>{t.footerNote}</p><p>{t.disclaimer}</p></div>
      </Stack>
      {(primary || showLocation) && (
        <StickyActionBar className="help-actions">
          {primary && (demo ? (
            <DemoCallButton label={callLabel} demoMessage={demo.callDemoMessage} />
          ) : (
            <TrackedCallLink href={telHref(primary.phone)} code={code} scanId={scanId} token={locationToken} target="contact"
              className="sticker-btn sticker-btn-danger help-call">
              <PhoneIcon className="size-6 shrink-0" />
              <span>{callLabel}</span>
            </TrackedCallLink>
          ))}
          {showLocation && locationButton}
        </StickyActionBar>
      )}
    </Container>
  );

  return hasCommunicator ? (
    <CommunicatorDialog key={communicator.join(",")} locale={locale} items={communicator} labels={dict.communicator} ownerHint={view.summary.trim()}>
      {screen}
    </CommunicatorDialog>
  ) : screen;
}
