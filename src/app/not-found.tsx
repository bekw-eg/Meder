import { headers } from "next/headers";
import { Container, PageHeader, Stack } from "@/components/layout";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";
import { Illustration } from "@/components/ui/illustrations";
import { Card } from "@/components/ui/surfaces";
import { getDict } from "@/lib/i18n/server";
import { CARD_PATH_HEADER } from "@/lib/nfc";
import { CardUnavailable } from "./c/[code]/card-unavailable";

export default async function NotFound() {
  const cardPath = (await headers()).get(CARD_PATH_HEADER);
  if (cardPath) return <CardUnavailable retryHref={cardPath} />;

  const { dict } = await getDict();
  const t = dict.pageNotFound;
  return (
    <>
      <SiteHeader />
      <Container as="main" size="small" id="main" className="status-screen">
        <Card>
          <Stack>
            <Illustration kind="bag" />
            <PageHeader title={t.title} description={t.text} />
            <div className="status-actions">
              <ButtonLink href="/">{t.homeCta}</ButtonLink>
              <ButtonLink href="/demo" variant="ghost">{t.demoCta}</ButtonLink>
            </div>
          </Stack>
        </Card>
      </Container>
      <SiteFooter />
    </>
  );
}
