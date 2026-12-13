import { Container, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDict } from "@/lib/i18n/server";
import { EmergencyNumbers } from "./emergency-numbers";

export default async function CardNotFound() {
  const { dict } = await getDict();

  return (
    <Container as="main" id="main" size="small" className="flex-1 py-6">
      <Stack>
        <div className="flex justify-end">
          <LanguageSwitcher />
        </div>
        <Card variant="tinted">
          <h1 className="font-display text-2xl text-ink">{dict.notFound.title}</h1>
          <p className="mt-3 text-lg font-medium text-ink-2">{dict.notFound.text}</p>
        </Card>
        <EmergencyNumbers />
      </Stack>
    </Container>
  );
}
