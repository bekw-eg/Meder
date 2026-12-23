import { ButtonLink } from "@/components/ui";
import { Illustration } from "@/components/ui/illustrations";
import { Card } from "@/components/ui/surfaces";
import type { ownerTranslator } from "@/lib/i18n/owner-text";

/** Кабинет без карточек: что предстоит сделать и с чего начать. */
export function FirstSteps({ t }: { t: ReturnType<typeof ownerTranslator> }) {
  const steps = [
    [t("Заполните карточку"), t("Имя, что делать рядом с человеком и кому звонить.")],
    [t("Проверьте её с другого телефона"), t("Код появится на экране, печатать для этого ничего не нужно.")],
    [t("Подключите Telegram и закрепите код"), t("Вы узнаете об открытии карточки. Подойдёт наклейка или браслет.")],
  ];
  return (
    <Card variant="tinted" className="space-y-5">
      <div className="flex items-center gap-4">
        <Illustration kind="card" />
        <p className="font-display text-xl">{t("Карточек пока нет. Вот как всё устроено:")}</p>
      </div>
      <ol className="space-y-4">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent font-bold text-accent-ink">{i + 1}</span>
            <div><p className="font-bold">{title}</p><p className="text-sm text-ink-2">{text}</p></div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/dashboard/cards/new">{t("Создать первую карточку")}</ButtonLink>
        <ButtonLink href="/demo" target="_blank" variant="secondary">{t("Посмотреть пример")}</ButtonLink>
      </div>
    </Card>
  );
}
