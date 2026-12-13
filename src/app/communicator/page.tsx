import { Container } from "@/components/layout";
import type { Metadata } from "next";
import { Communicator } from "@/components/communicator";
import { SiteHeader } from "@/components/site-header";
import { COMMUNICATOR_ITEMS } from "@/lib/communicator";
import { getDict } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDict();
  return { title: dict.communicator.open };
}

export default async function CommunicatorPage() {
  const { dict } = await getDict();

  return (
    <>
      <SiteHeader action={null} />
      <Container as="main" id="main" size="small" className="flex-1 py-6">
        <Communicator items={COMMUNICATOR_ITEMS} labels={dict.communicator} />
      </Container>
    </>
  );
}
