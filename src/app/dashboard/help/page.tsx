import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import { Icon } from "@/components/ui/icon";
import { requireUser } from "@/lib/auth";
import { getOwnerTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("Помощь") };
}

function Topic({ title, link, children }: { title: string; link?: readonly [href: string, label: string]; children: ReactNode }) {
  return (
    <details className="group border-t border-rule first:border-t-0">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 font-bold [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        <Icon name="down" className="size-4 shrink-0 transition-[rotate] duration-(--dur-micro) ease-(--ease-out) group-open:rotate-180" />
      </summary>
      <div className="pb-4 text-ink-2">
        <p>{children}</p>
        {link && <Link href={link[0]} className="mt-1 inline-flex min-h-11 items-center font-bold text-accent-deep underline underline-offset-4">{link[1]}</Link>}
      </div>
    </details>
  );
}

export default async function HelpPage() {
  const [t] = await Promise.all([getOwnerTranslator(), requireUser()]);
  const cards = ["/dashboard", t("Мои карточки")] as const;
  return (
    <Stack className="owner-settings">
      <PageHeader title={t("Помощь")} />
      <div className="rounded-control border border-danger/40 bg-danger-soft p-4 font-medium">
        <p>{t("Если человеку плохо, сразу звоните. Meder не вызывает скорую сам.")}</p>
        <p className="mt-2 flex flex-wrap gap-3">
          <a href="tel:103" className="sticker-btn sticker-btn-danger">103</a>
          <a href="tel:112" className="sticker-btn sticker-btn-danger-outline">112</a>
        </p>
      </div>
      <Card>
        <Topic title={t("Человек потерялся")} link={cards}>
          {t("На его карточке нажмите «Пропал…». Тот, кто откроет код, увидит просьбу остаться рядом и позвонить вам, а уведомления придут со звуком. Когда человек найдётся, выключите режим там же.")}
        </Topic>
        <Topic title={t("Потерялись наклейка или браслет")} link={cards}>
          {t("Откройте «Наклейки и браслет» на карточке и отключите только потерянную вещь. Остальные коды продолжат работать.")}
        </Topic>
        <Topic title={t("Не приходят уведомления")} link={["/dashboard/telegram", t("Уведомления в Telegram")]}>
          {t("Отправьте тестовое сообщение. Если оно не пришло, откройте чат с ботом и нажмите «Start»: возможно, бот заблокирован.")}
        </Topic>
        <Topic title={t("Как медик увидит диагнозы и лекарства")} link={cards}>
          {t("По ПИН-коду, который вы сообщите по телефону, или без кода, если вы включили экстренный доступ. Режим выбирают в карточке: «Изменить», раздел 5.")}
        </Topic>
        <Topic title={t("Как открыть карточку близкому")} link={cards}>
          {t("Откройте «Доступ близких» на карточке и укажите почту человека. Meder не отправляет письмо сам: скажите близкому войти на сайт с этой почтой, и приглашение появится в его кабинете.")}
        </Topic>
        <Topic title={t("Как проверить, что всё работает")} link={cards}>
          {t("Откройте «Проверка» на карточке. Понадобится второй телефон: вы увидите, что видят посторонние, и убедитесь, что уведомления доходят.")}
        </Topic>
      </Card>
    </Stack>
  );
}
