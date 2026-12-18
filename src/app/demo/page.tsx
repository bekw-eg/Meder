import { publicMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { CardScreen } from "@/app/c/[code]/card-screen";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { COMMUNICATOR_ITEMS } from "@/lib/communicator";
import { getDemoCard } from "@/lib/demo-card";
import { getDict } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDict();
  return publicMetadata("/demo", dict.demo.metaTitle, dict.demo.metaDescription);
}

export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { missing } = await searchParams;
  const { locale, dict } = await getDict();
  const { publicView, medicView } = getDemoCard(locale);

  return (
    <>
      <SiteHeader />
      <CardScreen
        code="demo"
        view={publicView}
        communicator={COMMUNICATOR_ITEMS}
        missing={missing === "1"}
        demo={{
          medicView,
          bannerTitle: dict.demo.bannerTitle,
          bannerText: dict.demo.bannerText,
          createCta: dict.demo.createCta,
          callDemoMessage: dict.demo.callDemoMessage,
          messageDemoMessage: dict.demo.messageDemoMessage,
          locationDemoMessage: dict.demo.locationDemoMessage,
        }}
      />
      <SiteFooter />
    </>
  );
}
