"use client";

import Link from "next/link";
import { CommunicatorIcon } from "@/app/c/[code]/communicator-icons";
import { Field, inputStyles } from "@/components/ui";
import type { MedicAccessMode } from "@/lib/card-view";
import { COMMUNICATOR_ITEMS, type CommunicatorItem } from "@/lib/communicator";
import { ru } from "@/lib/i18n/dictionaries/ru";
import { DEFAULT_SEIZURE_MINUTES, SEIZURE_MINUTES_OPTIONS } from "@/lib/seizure";
import type { FieldErrors } from "@/lib/validation/card";

const MEDIC_ACCESS_OPTIONS: { value: MedicAccessMode; title: string; text: string }[] = [
  {
    value: "break_glass",
    title: "Экстренный доступ — рекомендуем",
    text: "Медик нажимает «Я медик» и подтверждает — данные открываются без кода, а вам сразу приходит срочное уведомление в Telegram. Нажать кнопку технически может любой, поэтому каждое такое открытие видно в журнале.",
  },
  {
    value: "pin",
    title: "Только по ПИН-коду",
    text: "Данные откроет только тот, кто знает код. Если врач кода не знает и до вас не дозвонились, он их не увидит.",
  },
];

export function MedicOptionsSection({
  id,
  hasPin,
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
        <div className="border-b border-rule pb-4">
          <h2 id={id("medic")} className="font-display text-lg text-ink sm:text-xl">
            Как медик откроет скрытые данные
          </h2>
          <p className="mt-1 text-sm font-medium text-muted">
            Скрытые метки, вес, лекарства, все контакты, дата рождения и фото (если оно не открыто всем).
          </p>
        </div>

        <fieldset className="space-y-3">
          <legend className="sr-only">Режим доступа медика</legend>
          {MEDIC_ACCESS_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border-[1.5px] p-4 ${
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
                <span className="mt-0.5 block text-sm font-medium text-ink-2">{option.text}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {errors.medicAccess ? <p className="font-bold text-danger-strong">{errors.medicAccess}</p> : null}

        {medicAccess === "pin" ? (
          <div className="space-y-4 rounded-2xl border border-rule bg-paper p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">
                4–8 цифр. Сообщите его врачу заранее. Не пишите ПИН на браслете: его прочитает любой. Мы храним только
                зашифрованный хэш — восстановить ПИН нельзя, только задать новый.
              </p>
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
                label={hasPin ? "Новый ПИН" : "ПИН"}
                hint={hasPin ? "Оставьте пустым, чтобы не менять." : "4–8 цифр."}
                error={errors.pin}
              >
                <input
                  id={id("pinInput")}
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={8}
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

      <div className="space-y-3 border-t border-rule pt-5">
        <Field
          id={id("seizureTimer")}
          label="Таймер приступа на карточке"
          hint={
            <>
              Кнопка «Начался приступ»: человек рядом засекает время, видит короткие правила, а после порога — кнопку
              вызова 103. Вам приходят срочные уведомления о начале, превышении порога и конце приступа.{" "}
              <strong className="text-ink">Кнопку видит любой, кто отсканирует QR</strong> — по ней можно понять, что у
              человека бывают приступы. Обычно скорую вызывают, если приступ длится дольше {DEFAULT_SEIZURE_MINUTES}{" "}
              минут; уточните порог у своего врача.
            </>
          }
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
            <option value="">Не показывать</option>
            {SEIZURE_MINUTES_OPTIONS.map((m) => (
              <option key={m} value={m}>
                Показывать, вызывать 103 после {m} мин{m === DEFAULT_SEIZURE_MINUTES ? " (обычно)" : ""}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className="space-y-3 border-t border-rule pt-5">
        <legend className="text-sm font-bold text-ink">Картинки для общения</legend>
        <p className="text-sm text-muted">
          Если человек почти не говорит: на карточке появится кнопка с крупными картинками, которые он может показать
          пальцем. Подписи — на языке того, кто сканирует. Отметьте нужные; ничего не отмечено — кнопки не будет.
        </p>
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
          <span className="text-sm font-semibold text-ink sm:text-base">
            Я — сам этот человек, его родитель или законный представитель. Я согласен(на), что эти данные хранятся в
            Meder и показываются по QR-коду так, как указано выше. Подробнее — в{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="font-extrabold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >
              политике конфиденциальности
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
