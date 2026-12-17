import { Container, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDict } from "@/lib/i18n/server";
import { EmergencyNumbers } from "./emergency-numbers";

/**
 * Заглушка для браслета, отмеченного потерянным: данных карточки нет.
 * Номера 103 и 112 остаются — вдруг рядом всё-таки человек, которому нужна помощь.
 */
export async function LostBraceletScreen({ ownerPreview }: { ownerPreview: boolean }) {
  const { dict } = await getDict();

  return (
    <Container as="main" id="main" size="small" className="flex-1 py-6">
      <Stack>
        <div className="flex justify-end">
          <LanguageSwitcher />
        </div>
        <Card variant="tinted">
          <h1 className="font-display text-2xl text-ink">{dict.lostBracelet.title}</h1>
          <p className="mt-3 text-lg font-medium text-ink-2">{dict.lostBracelet.text}</p>
          {ownerPreview ? (
            <p className="mt-3 text-base font-semibold text-ink">{dict.lostBracelet.ownerPreview}</p>
          ) : null}
        </Card>
        <EmergencyNumbers />
      </Stack>
    </Container>
  );
}
