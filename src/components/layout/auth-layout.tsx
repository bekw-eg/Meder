import type { ReactNode } from "react";
import { Container, PageHeader, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import { Illustration } from "@/components/ui/illustrations";
import { getDict } from "@/lib/i18n/server";

export async function AuthLayout({ title, description, children, mode }: {
  title: string; description: string; children: ReactNode; mode: "card" | "lock" | "send";
}) {
  const { dict } = await getDict();
  return (
    <Container as="main" id="main" className="auth-layout">
      <Card className="auth-card">
        <div className="auth-art">
          <Illustration kind={mode} />
          <p className="font-display">{dict.landing.footer}</p>
        </div>
        <Stack>
          <PageHeader title={title} description={description} />
          {children}
        </Stack>
      </Card>
    </Container>
  );
}
