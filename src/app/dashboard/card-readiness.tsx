import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import type { ownerTranslator } from "@/lib/i18n/owner-text";

export function CardReadiness({ card, telegramLinked, t }: {
  card: {
    id: string;
    is_active: boolean;
    summary: string;
    contacts: { phone: string }[];
    scan_log: { id: string }[];
  };
  telegramLinked: boolean;
  t: ReturnType<typeof ownerTranslator>;
}) {
  const edit = `/dashboard/cards/${card.id}/edit`;
  const qr = `/dashboard/cards/${card.id}/qr`;
  const steps = [
    { label: "Контакт указан", done: card.contacts.some(contact => Boolean(contact.phone.trim())), href: `${edit}#card-part-3` },
    { label: "Описание заполнено", done: Boolean(card.summary.trim()), href: `${edit}#card-part-1` },
    { label: "QR активен", done: card.is_active, href: qr },
    { label: "Карточка открывалась по QR", done: card.scan_log.length > 0, href: qr },
  ];
  const completed = steps.filter(step => step.done).length;
  return (
    <details className="card-readiness">
      <summary>
        <span>{t("Готовность карточки")}</span>
        <span className="ml-auto whitespace-nowrap">{t("{0} из {1}", completed, steps.length)}</span>
        <Icon name="down" className="size-4" />
      </summary>
      <ul>
        {steps.map(step => (
          <li key={step.label}>
            <Link href={step.href}>
              <Icon name={step.done ? "check" : "right"} className={`size-4 ${step.done ? "text-success" : "text-muted"}`} />
              <span className="flex-1">{t(step.label)}</span>
              <span className="sr-only">{step.done ? t("Готово") : t("Настроить")}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link href="/dashboard/telegram">
            <Icon name={telegramLinked ? "check" : "send"} className="size-4" />
            <span className="flex-1">{t(telegramLinked ? "Telegram подключён" : "Telegram — по желанию")}</span>
          </Link>
        </li>
      </ul>
      {!card.scan_log.length && <p>{t("Откройте карточку камерой телефона, чтобы проверить наклейку.")}</p>}
    </details>
  );
}
