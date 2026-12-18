import { publicMetadata } from "@/lib/seo";
import { Container, PageHeader, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import { Illustration } from "@/components/ui/illustrations";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDict } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDict();
  return publicMetadata("/privacy", dict.privacy.metaTitle, dict.privacy.lead);
}

export default async function PrivacyPage() {
  const { dict } = await getDict();
  const t = dict.privacy;

  return (
    <>
      <SiteHeader />

      <Container as="main" size="read" id="main" className="privacy-page">
        <Stack gap="lg">
          <PageHeader title={t.heading} />
          <Card variant="tinted" className="privacy-lead"><Illustration kind="lock" />{t.lead}</Card>
          {t.sections.map((section) => (
            <Card as="section" key={section.title}>
              <h2 className="font-display text-lg text-ink sm:text-xl">{section.title}</h2>
              {section.paragraphs?.map((p) => (
                <p key={p} className="mt-3 text-ink-2">
                  {p}
                </p>
              ))}
              {section.items ? (
                <ul className="mt-3 list-disc space-y-2 pl-6 text-ink-2">
                  {section.items.map((item) => (
                    <li key={item.text}>
                      {item.lead ? <strong className="font-bold text-ink">{item.lead} </strong> : null}
                      {item.text}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Card>
          ))}
        </Stack>
      </Container>

      <SiteFooter />
    </>
  );
}
