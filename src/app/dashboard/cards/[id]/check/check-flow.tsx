"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import type { loadCheck } from "@/lib/meder-check";
import { formatAstana } from "@/lib/time";
import { advanceCheck, type CheckAction } from "./actions";

type View = NonNullable<Awaited<ReturnType<typeof loadCheck>>>["view"];

function Item({ label, value, href, done, optional }: {
  label: string; value: string; href: string; done: boolean; optional?: boolean;
}) {
  const t = useOwnerTranslator();
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 py-3">
        <span className={`grid size-7 shrink-0 place-items-center rounded-full ${done ? "bg-brand-soft text-success" : optional ? "bg-paper-2" : "bg-warn-soft"}`}>
          {done ? <Icon name="check" /> : <span aria-hidden>{optional ? "+" : "!"}</span>}
          <span className="sr-only">{done ? t("Готово") : t("Настроить")}</span>
        </span>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span className="block text-sm text-muted">{label}</span>
          <span className="font-semibold group-hover:underline">{value}</span>
        </span>
        <Icon name="pencil" className="size-4 text-accent-deep" />
      </Link>
    </li>
  );
}

export function CheckFlow({ id, view, active, summary, code, qr, lost }: {
  id: string; view: View; active: boolean; summary: string; code: string; qr: string | null; lost: boolean;
}) {
  const t = useOwnerTranslator();
  const router = useRouter();
  const [busy, transition] = useTransition();
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [restart, setRestart] = useState(false);
  const [preview, setPreview] = useState(false);
  const [verified, setVerified] = useState(false);
  const [access, setAccess] = useState(false);
  const { step, main, backup, emergency, linked, telegram } = view;
  const edit = `/dashboard/cards/${id}/edit#card-part-`;
  const print = `/dashboard/cards/${id}/qr`;
  const settings = `/dashboard/telegram?check=${id}`;
  const steps = [t("Сведения"), t("Проверка QR"), t("Telegram")];

  function act(action: CheckAction) {
    setError(false);
    transition(async () => {
      try {
        const result = await advanceCheck(id, view.token, action);
        if (result !== "ok") {
          setError(true);
          router.refresh();
        } else {
          window.scrollTo(0, 0);
        }
      } catch {
        setError(true);
      }
    });
  }

  function checkbox(label: string, checked: boolean, set: (v: boolean) => void) {
    return <label className="flex items-start gap-3 py-2 font-medium">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={checked}
        onChange={event => set(event.target.checked)} />
      {label}
    </label>;
  }

  function actionButton(action: CheckAction, label: ReactNode, disabled = false) {
    return <Button className="w-full" disabled={busy || disabled} onClick={() => act(action)}>
      {busy ? t("Сохраняем…") : label}
    </Button>;
  }

  const medic = emergency ? t("Экстренный доступ для медика")
    : view.accessReady ? t("Доступ медика по ПИН-коду") : t("ПИН для медика не задан");
  return (
    <section aria-busy={busy} className="panel space-y-5 bg-surface p-4 sm:p-7">
      <ol className="grid grid-cols-3 gap-2 text-center text-sm font-semibold">
        {steps.map((label, i) => (
          <li key={label} aria-current={step === i + 1 ? "step" : undefined}
            className={step > i ? "text-accent-deep" : "text-muted"}>
            <span className={`mb-2 block h-1.5 rounded-full ${step > i + 1 ? "bg-accent" : step === i + 1 ? "bg-accent-2-deep" : "bg-rule"}`} />
            {label}
          </li>
        ))}
      </ol>
      <div aria-live="polite">
        {step < 4 && <p className="text-sm font-semibold text-muted">{t("Шаг {0} из 3", step)}</p>}
        <h2 className="font-display text-2xl">
          {step === 1 ? t("Сверьте данные карточки") : step === 2 ? t("Испытайте наклейку")
            : step === 3 ? t("Проверьте уведомления")
            : telegram === "skipped" ? t("Проверено без Telegram") : t("Проверка пройдена")}
        </h2>
      </div>
      {step === 1 && <>
        {view.changed && <Alert tone="info">{t("Данные изменились. Проверьте карточку заново.")}</Alert>}
        <ul className="divide-y divide-rule border-y border-rule">
          <Item label={t("Основной номер")} value={main ? main.name + " · " + main.phone : t("Укажите верный номер")}
            href={edit + 3} done={!!main} />
          <Item label={t("Запасной номер")} value={backup ? backup.name + " · " + backup.phone : t("Добавить другой номер по желанию")}
            href={edit + 3} done={!!backup} optional />
          <Item label={t("Описание")} value={summary.trim() || t("Добавьте краткую инструкцию")} href={edit + 1} done={!!summary.trim()} />
          <Item label={t("Основная наклейка")} value={active ? t("QR активен") : t("Включить QR")}
            href={view.mainDisabled ? `/dashboard/cards/${id}/ids` : print + "#manage-title"} done={active} />
          <Item label={t("Доступ медика")} value={medic} href={edit + 5} done={view.accessReady} />
        </ul>
        {emergency && !linked && <Alert>
          {t("Для экстренного доступа подключите Telegram или выберите ПИН-код.")}
          <Link className="block py-2 underline" href={settings}>{t("Подключить Telegram")}</Link>
        </Alert>}
        {!view.ready && <p className="text-sm font-semibold">{t("Чтобы продолжить, исправьте пункты со знаком «!».")}</p>}
        {active && <ButtonLink href={`/c/${code}`} target="_blank" rel="noopener" variant="secondary"
          className="w-full" onClick={() => setPreview(true)}><Icon name="eye" />{t("Как видят по QR")}</ButtonLink>}
        {view.ready && <>
          <p className="text-sm text-muted">{t("Откройте предпросмотр и убедитесь, что посторонним видны только нужные сведения.")}</p>
          <fieldset disabled={!preview}>
            {checkbox(t("Номера верны, открытые данные проверены"), verified, setVerified)}
          </fieldset>
          {actionButton("start", t("Перейти к проверке QR"), !verified || !preview)}
        </>}
      </>}
      {step === 2 && <>
        <Alert tone="info">{t("Предупредите близких о тесте. При открытии карточки им могут прийти настоящие уведомления.")}</Alert>
        <p>{t("Наведите камеру другого телефона на этот код или на напечатанную наклейку. На нём не должно быть входа в ваш кабинет. Найдите кнопку звонка, не нажимая её.")}</p>
        {qr && <div role="img" aria-label={t("QR основной наклейки")} className="mx-auto w-full max-w-60 rounded-control border border-rule bg-white p-2"
          dangerouslySetInnerHTML={{ __html: qr }} />}
        {lost && <Alert>{t("Браслет отмечен потерянным. Проверка QR не проверяет NFC.")}</Alert>}
        <div className="rounded-control bg-paper p-4" role="status">
          {view.scan ? <p className="flex items-center gap-2 font-semibold text-success"><Icon name="check" />{t("Новое открытие по QR")} · {formatAstana(view.scan)}</p> :
            <>
              <p className="mb-3 text-sm">{refresh && !busy
                ? t("Нового открытия пока нет. Проверьте интернет и откройте QR в приватной вкладке через минуту.")
                : t("После сканирования обновите журнал. Предпросмотр владельца не учитывается.")}</p>
              <Button className="w-full" variant="secondary" disabled={busy} onClick={() => {
                setRefresh(true);
                transition(() => router.refresh());
              }}>{busy ? t("Проверяем…") : t("Проверить открытие")}</Button>
            </>}
        </div>
        <div>
          <p className="font-bold">{medic}</p>
          <p className="mt-1 text-sm text-muted">{emergency
            ? t("На втором телефоне проверьте экстренное открытие. Оно попадёт в журнал и вызовет уведомление.")
            : t("На втором телефоне откройте раздел медика с ПИН-кодом. После проверки закройте вкладку.")}</p>
          <div className="flex flex-wrap gap-x-4 text-sm font-semibold text-accent-deep underline">
            <Link className="py-3" href={print}>{t("QR и печать")}</Link>
            <Link className="py-3" href={edit + 5}>{t("Доступ медика")}</Link>
          </div>
        </div>
        <fieldset disabled={!view.scan}>
          {checkbox(t("На другом телефоне видна кнопка звонка"), verified, setVerified)}
          {checkbox(t("Доступ к медицинским данным соответствует настройкам"), access, setAccess)}
        </fieldset>
        {actionButton("confirmScan", t("Перейти к уведомлениям"), !view.scan || !verified || !access)}
      </>}
      {step === 3 && <>
        {linked ? <>
          <p>{t("Тест получат все подключённые чаты. Подтвердите получение, когда увидите тестовое сообщение в Telegram.")}</p>
          {telegram === "sent" ? <>
            <Alert tone="info">{t("Telegram принял тест хотя бы для одного чата. Сообщение пришло?")}</Alert>
            {actionButton("received", t("Да, сообщение пришло"))}
            <Button className="w-full" variant="secondary" disabled={busy} onClick={() => act("missed")}>{t("Нет, не пришло")}</Button>
          </> : <>
            {(telegram === "failed" || telegram === "missed") && <Alert>
              {telegram === "failed" ? t("Не удалось отправить тест.") : t("Получение не подтверждено.")}
              {" "}{t("Проверьте привязку и убедитесь, что бот не заблокирован.")}
            </Alert>}
            {actionButton("send", telegram === "pending" ? t("Отправить тестовое сообщение") : t("Повторить отправку"))}
          </>}
        </> : <>
          <p>{t("Telegram не подключён. Можно завершить проверку QR без уведомлений.")}</p>
          <ButtonLink className="w-full" href={settings}>{t("Подключить Telegram")}</ButtonLink>
          <Button className="w-full" variant="secondary" disabled={busy} onClick={() => act("skip")}>{t("Завершить без Telegram")}</Button>
        </>}
        {linked && <ButtonLink variant="secondary" className="w-full" href={settings}>{t("Настройки Telegram")}</ButtonLink>}
      </>}
      {step === 4 && view.completed && <>
        <p className="text-sm text-muted">{formatAstana(view.completed)} {t("(Астана)")}</p>
        <ul className="space-y-4 rounded-control bg-brand-soft p-4 font-semibold">
          {[t("Контакты и открытые данные сверены"), t("QR, кнопка звонка и доступ медика проверены"),
            ...(telegram === "received" ? [t("Получение теста подтверждено")] : [])].map(label =>
            <li className="flex gap-2" key={label}><Icon name="check" className="mt-0.5 size-5" />{label}</li>)}
        </ul>
        {telegram === "skipped" && <ButtonLink href={settings} variant="secondary" className="w-full">{t("Подключить Telegram")}</ButtonLink>}
        {!backup && <ButtonLink href={edit + 3} variant="secondary" className="w-full">{t("Добавить запасной номер")}</ButtonLink>}
        <ButtonLink href={`/dashboard/cards/${id}/family#review`} variant="secondary" className="w-full">
          <Icon name="clock" />{t("Настроить напоминание о проверке")}
        </ButtonLink>
        <ButtonLink className="w-full" href="/dashboard">{t("← Мои карточки")}</ButtonLink>
      </>}
      {error && <Alert>{t("Не удалось сохранить шаг. Обновите страницу и повторите попытку.")}</Alert>}
      {step > 1 && (restart ? <div className="space-y-2 border-t border-rule pt-4">
        <p>{t("Сбросить результат этой проверки?")}</p>
        <Button variant="secondary" disabled={busy} onClick={() => act("restart")}>{t("Начать заново")}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => setRestart(false)}>{t("Отмена")}</Button>
      </div> : <Button className="w-full" variant="ghost" disabled={busy} onClick={() => setRestart(true)}>{t("Повторить проверку")}</Button>)}
    </section>
  );
}
