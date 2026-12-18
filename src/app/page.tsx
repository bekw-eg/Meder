import { publicOrigin } from "@/lib/seo";
import Link from "next/link";
import { PhoneIcon } from "@/app/c/[code]/icons";
import { Logo } from "@/components/brand";
import { CommunicatorIcon } from "@/components/communicator-icons";
import { Container, Grid, Section, Stack } from "@/components/layout";
import { Reveal } from "@/components/layout/reveal";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Alert, ButtonLink } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { Illustration, Landscape, Portrait } from "@/components/ui/illustrations";
import { Card } from "@/components/ui/surfaces";
import { siteUrl } from "@/lib/env";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { getDict } from "@/lib/i18n/server";
import { qrSvg } from "@/lib/qr";

export const metadata = { alternates: { canonical: publicOrigin + "/" } };

function Preview({ dict, qr }: { dict: Dictionary; qr: string }) {
  const t = dict.landing.heroPreview;
  return (
    <Link href="/demo" className="product-stage" aria-label={t.openLabel}>
      <Landscape />
      <div className="model-phone" aria-hidden>
        <div className="model-brand"><Logo className="w-[5.8em]" /></div>
        <div className="model-id">
          <Portrait />
          <strong className="font-display">{t.personName}</strong>
          <p>{dict.landing.note}</p>
        </div>
        <div className="model-directions">
          <strong>{dict.card.doTitle}</strong>
          <p><Icon name="check" className="size-[1.3em]" />{t.doItem}</p>
        </div>
        <div className="model-call"><PhoneIcon className="size-[1.35em] shrink-0" />{t.callCta}</div>
      </div>
      <div className="model-tag" aria-hidden>
        <div className="tag-code" dangerouslySetInnerHTML={{ __html: qr }} />
        <div className="tag-label">
          <Logo theme="dark" className="w-[14cqw]" />
          <svg viewBox="0 0 30 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M4 9q2 3 0 6m5-9q4 6 0 12m5-14q6 8 0 16m5-18q8 10 0 20"/>
          </svg>
        </div>
      </div>
    </Link>
  );
}

const stepArt = ["card", "bag", "scan"] as const;
const audienceIcons = ["chat", "clock", "person", "heart", "home"] as const;
const accessIcons = ["eye", "lock", "shield"] as const;

export default async function Home({ searchParams }: PageProps<"/">) {
  const [{ dict }, params] = await Promise.all([getDict(), searchParams]);
  const t = dict.landing;
  const demoQrSvg = await qrSvg(`${siteUrl()}/demo`);
  const create = (
    <ButtonLink href="/login?mode=signup" className="create-card">{t.create}<Icon name="right" /></ButtonLink>
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Meder",
            url: publicOrigin + "/",
            description: dict.meta.description,
            inLanguage: ["ru", "kk", "en"],
          }).replace(/</g, "\\u003c"),
        }}
      />
      <SiteHeader navigation />
      <main id="main" className="landing">
        {params.account === "deleted" && <Container><Alert tone="success">{dict.common.accountDeleted}</Alert></Container>}
        <Container as="section" className="hero">
          <div className="hero-copy">
            <h1 className="font-display">{t.title} {t.second} <span>{t.highlight}
              <svg viewBox="0 0 250 20" fill="none" preserveAspectRatio="none" aria-hidden>
                <path d="M4 15Q108-3 245 10" stroke="#ffbb69" strokeWidth="8" strokeLinecap="round" />
              </svg>
            </span></h1>
            <p>{t.intro}</p>
            <div className="hero-actions">
              {create}
              <ButtonLink href="/demo" variant="secondary">{t.demoButton}</ButtonLink>
            </div>
            <div className="hero-trust"><Icon name="shield" />{t.reassurance}</div>
          </div>
          <Preview dict={dict} qr={demoQrSvg} />
        </Container>
        <Reveal>
          <Section tone="white" aria-labelledby="how">
            <Container>
              <h2 id="how" className="font-display">{t.howTitle}</h2>
              <Grid as="ol" columns={3} className="steps">
                {t.steps.map((step, i) => (
                  <Card as="li" key={step.title}>
                    <span aria-hidden>{i + 1}</span>
                    <Illustration kind={stepArt[i]} />
                    <h3 className="font-display">{step.title}</h3>
                    <p>{step.text}</p>
                  </Card>
                ))}
              </Grid>
            </Container>
          </Section>
          <Section aria-labelledby="who">
            <Container>
              <h2 id="who" className="font-display">{t.who}</h2>
              <Grid as="ul" className="audience">
                {t.audience.map((item, i) => (
                  <Card as="li" key={item.title}>
                    <Icon name={audienceIcons[i]} className="size-8" />
                    <h3 className="font-display">{item.title}</h3>
                    <p>{item.text}</p>
                  </Card>
                ))}
                <li>
                  <Link href="/communicator" className="tool-link">
                    <CommunicatorIcon item="yes" className="size-9" />
                    <span className="font-display">{dict.communicator.standalone}</span>
                    <Icon name="right" className="size-7" />
                  </Link>
                </li>
              </Grid>
            </Container>
          </Section>
          <Section tone="mint" aria-labelledby="access">
            <Container className="access-layout">
              <div>
                <h2 id="access" className="font-display">{t.access}</h2>
                <div className="levels">
                  {t.levels.map((level, i) => (
                    <div key={level.title}>
                      <Icon name={accessIcons[i]} className="size-12" />
                      <div><h3 className="font-display">{level.title}</h3><p>{level.text}</p></div>
                    </div>
                  ))}
                </div>
              </div>
              <Card as="aside" className="privacy-note">
                <Illustration kind="lock" />
                <h3 className="font-display">{t.noTrackTitle}</h3>
                <p>{t.noTrackText}</p>
                <Link href="/privacy">{t.privacyLink}<Icon name="right" /></Link>
              </Card>
            </Container>
          </Section>
          <Section tone="white" aria-labelledby="faq">
            <Container className="faq-layout">
              <h2 id="faq" className="font-display">{t.faqTitle}</h2>
              <div>
                {t.faq.map((item) => (
                  <details key={item.q}>
                    <summary>{item.q}<Icon name="plus" className="size-7" /></summary>
                    <p className="faq-answer">{item.a}</p>
                  </details>
                ))}
              </div>
            </Container>
          </Section>
          <Section className="closing">
            <Container>
              <Stack>
                <h2 className="font-display">{t.cta}</h2>
                {create}
              </Stack>
            </Container>
          </Section>
        </Reveal>
      </main>
      <SiteFooter />
    </>
  );
}
