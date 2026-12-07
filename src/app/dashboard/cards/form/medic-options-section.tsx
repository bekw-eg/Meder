"use client";

import Link from "next/link";
import { CommunicatorIcon } from "@/components/communicator-icons";
import { Field, inputStyles } from "@/components/ui";
import type { MedicAccessMode } from "@/lib/card-view";
import { COMMUNICATOR_ITEMS, type CommunicatorItem } from "@/lib/communicator";
import { ru } from "@/lib/i18n/dictionaries/ru";
import { DEFAULT_SEIZURE_MINUTES, SEIZURE_MINUTES_OPTIONS } from "@/lib/seizure";
import type { FieldErrors } from "@/lib/validation/card";

const MEDIC_ACCESS_OPTIONS: { value: MedicAccessMode; title: string; text: string }[] = [
  {
    value: "break_glass",
    title: "Экстренный доступ без кода",
    text:
      "Кнопку «Я медик» может нажать любой, у кого есть ссылка с наклейки. Он увидит метки, вес и лекарства — без фото, даты рождения и других номеров. Вам сразу приходит срочное уведомление, поэтому режим работает только с подключённым Telegram.",
  },
  {
    value: "pin",
    title: "Только по ПИН-коду",
    text: "Откроет только тот, кто знает ваш код из 4–8 цифр. Врачу скорой код придётся сообщить по телефону.",
  },
];

export function MedicOptionsSection({
  id,
  hasPin,
  telegramLinked,
  medicAccess,
  seizureTimer,
  communicator,
  errors,
  onMedicAccessChange,
  onSeizureTimerChange,
  onCommunicatorChange,
}: {
  id: (name: string) => string;
  hasPin: boolean;
  /** Подключено ли хоть одно уведомление: без него экстренный доступ не работает. */
  telegramLinked: boolean;
  medicAccess: MedicAccessMode;
  seizureTimer: string;
  communicator: CommunicatorItem[];
  errors: FieldErrors;
  onMedicAccessChange: (mode: MedicAccessMode) => void;
  onSeizureTimerChange: (val: string) => void;
  onCommunicatorChange: (next: CommunicatorItem[]) => void;
}) {
  function invalid(path: string) {
    return errors[path] ? { "aria-invalid": true as const, "aria-describedby": `${id(path)}-error` } : {};
  }

  return (
    <section aria-labelledby={id("medic")} className="sticker-card space-y-6 p-5 sm:p-7">
      <div className="space-y-4">
        <h2 id={id("medic")} className="font-display border-b border-rule pb-4 text-lg text-ink sm:text-xl">
          Доступ медика и инструменты
        </h2>

        <fieldset className="space-y-2.5">
          <legend className="sr-only">Режим доступа медика</legend>
          {MEDIC_ACCESS_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border-[1.5px] p-3.5 ${
                medicAccess === option.value ? "border-ink bg-paper" : "border-rule bg-surface"
              }`}
            >
              <input
                type="radio"
                name="medicAccess"
                value={option.value}
                checked={medicAccess === option.value}
                onChange={() => onMedicAccessChange(option.value)}
                className="mt-1 size-5 shrink-0 accent-accent"
              />
              <span>
                <span className="block font-bold text-ink">{option.title}</span>
                <span className="mt-0.5 block text-sm text-ink-2">{option.text}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {errors.medicAccess ? <p className="font-bold text-danger-strong">{errors.medicAccess}</p> : null}
        {medicAccess === "break_glass" && !telegramLinked && !errors.medicAccess ? (
          <p className="rounded-2xl border-[1.5px] border-danger/40 bg-danger-soft p-3.5 text-sm font-semibold text-ink">
            Telegram не подключён. Без уведомлений экстренный доступ не сработает: сначала{" "}
            <Link href="/dashboard/telegram" className="font-extrabold underline underline-offset-4">
              подключите Telegram
            </Link>{" "}
            или выберите режим по ПИН-коду.
          </p>
        ) : null}

        {medicAccess === "pin" ? (
          <div className="space-y-3 rounded-2xl border border-rule bg-paper p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">Не пишите ПИН на самой наклейке.</p>
              <span
                className={`sticker-badge text-xs ${
                  hasPin ? "border-success/35 bg-success-soft text-ink" : "border-rule bg-paper text-muted"
                }`}
              >
                {hasPin ? "ПИН задан" : "ПИН не задан"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
              <Field
                id={id("pinInput")}
                label={hasPin ? "Новый ПИН" : "ПИН (4–8 цифр)"}
                hint={hasPin ? "Оставьте пустым, чтобы не менять." : undefined}
                error={errors.pin}
              >
                <input
                  id={id("pinInput")}
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="new-password"
                  maxLength={8}
                  onInput={(e) => {
                    e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
                  }}
                  className={`${inputStyles} font-bold tracking-[0.25em]`}
                  {...invalid("pin")}
                />
              </Field>
              {hasPin ? (
                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-line bg-paper px-3.5 py-2 text-sm font-semibold text-ink">
                  <input type="checkbox" name="removePin" className="size-5 shrink-0 accent-accent" />
                  <span>Убрать ПИН</span>
                </label>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="border-t border-rule pt-5">
        <Field
          id={id("seizureTimer")}
          label="Таймер приступа"
          hint="Секундомер и кнопка вызова 103 прямо на карточке. Порог не больше 5 минут; меньше — только если так советует ваш врач."
          error={errors.seizureTimer}
        >
          <select
            id={id("seizureTimer")}
            name="seizureTimer"
            value={seizureTimer}
            onChange={(e) => onSeizureTimerChange(e.target.value)}
            className={inputStyles}
            {...invalid("seizureTimer")}
          >
            <option value="">Выключен</option>
            {SEIZURE_MINUTES_OPTIONS.map((m) => (
              <option key={m} value={m}>
                Вызывать 103 после {m} мин{m === DEFAULT_SEIZURE_MINUTES ? " (обычно)" : ""}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className="space-y-2.5 border-t border-rule pt-5">
        <legend className="text-sm font-bold text-ink">Картинки для общения</legend>
        <p className="text-sm text-muted">Крупные пиктограммы, которые человек может показать пальцем.</p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {COMMUNICATOR_ITEMS.map((item) => (
            <label
              key={item}
              className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] border-line bg-paper px-3 py-2 text-sm font-semibold text-ink has-[:checked]:border-ink has-[:checked]:bg-surface"
            >
              <input
                type="checkbox"
                name="communicator"
                value={item}
                checked={communicator.includes(item)}
                onChange={(e) =>
                  onCommunicatorChange(
                    e.target.checked ? [...communicator, item] : communicator.filter((x) => x !== item),
                  )
                }
                className="size-5 shrink-0 accent-accent"
              />
              <CommunicatorIcon item={item} className="size-6 shrink-0" />
              <span className="min-w-0">{ru.communicator.items[item]}</span>
            </label>
          ))}
        </div>
        {errors.communicator ? <p className="font-bold text-danger-strong">{errors.communicator}</p> : null}
      </fieldset>

      <div className="rounded-2xl border border-rule bg-paper p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="consent"
            className="mt-1 size-5 shrink-0 accent-accent"
            {...invalid("consent")}
          />
          <span className="text-sm font-semibold text-ink">
            Я — сам этот человек или законный представитель и согласен с{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="font-extrabold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >
              политикой конфиденциальности
            </Link>
            .
          </span>
        </label>
        {errors.consent ? (
          <p id={`${id("consent")}-error`} className="mt-2 text-sm font-bold text-danger-strong">
            {errors.consent}
          </p>
        ) : null}
      </div>
    </section>
  );
}
