"use client";

import { useOwnerLocale, useOwnerTranslator } from "@/lib/i18n/owner-locale";
import Link from "next/link";
import { CommunicatorIcon } from "@/components/communicator-icons";
import { Field, inputStyles } from "@/components/ui";
import type { MedicAccessMode } from "@/lib/card-view";
import { COMMUNICATOR_ITEMS, type CommunicatorItem } from "@/lib/communicator";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_SEIZURE_MINUTES, SEIZURE_MINUTES_OPTIONS } from "@/lib/seizure";
import type { FieldErrors } from "@/lib/validation/card";
import { useRefreshOnReturn } from "../../use-refresh-on-return";

const MEDIC_ACCESS_OPTIONS: { value: MedicAccessMode; title: string; text: string }[] = [
  {
    value: "break_glass",
    title: "Экстренный доступ без кода",
    text:
      "Любой, у кого есть ссылка, сможет увидеть все медицинские метки, вес, лекарства, экстренный препарат и год рождения. Из контактов будет виден только главный, а фото будет видно, если вы сделали его публичным. Режим требует подключённого Telegram. Доставка тревоги зависит от лимитов и доступности Telegram.",
  },
  {
    value: "pin",
    title: "Только по ПИН-коду",
    text: "Откроет только тот, кто знает ваш код из 6–8 цифр. Врачу скорой код придётся сообщить по телефону.",
  },
];

export function MedicOptionsSection({
  id,
  hasPin,
  family,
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
  family?: boolean;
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
  const t = useOwnerTranslator();
  // Telegram подключают в соседней вкладке: по возвращении предупреждение исчезает.
  useRefreshOnReturn(medicAccess === "break_glass" && !telegramLinked);
  const labels = getDictionary(useOwnerLocale()).communicator;
  function invalid(path: string) {
    return errors[path] ? { "aria-invalid": true as const, "aria-describedby": `${id(path)}-error` } : {};
  }

  return (
    <section aria-labelledby={id("medic")} className="space-y-6">
      <h2 id={id("medic")} className="sr-only">{t(family ? "Инструменты и согласие" : "Доступ медика и инструменты")}</h2>
      {!family && <div className="space-y-4">

        <fieldset className="space-y-2.5">
          <legend className="sr-only">{t("Режим доступа медика")}</legend>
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
                <span className="block font-bold text-ink">{t(option.title)}</span>
                <span className="mt-0.5 block text-sm text-ink-2">{t(option.text)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {errors.medicAccess ? <p className="font-bold text-danger-strong">{errors.medicAccess}</p> : null}
        {medicAccess === "break_glass" && !telegramLinked && !errors.medicAccess ? (
          <p className="rounded-2xl border-[1.5px] border-danger/40 bg-danger-soft p-3.5 text-sm font-semibold text-ink">{t("Telegram не подключён. Без уведомлений экстренный доступ не сработает: сначала")}{" "}
            <Link href="/dashboard/telegram" target="_blank" className="font-extrabold underline underline-offset-4">{t("подключите Telegram")}</Link>{" "}{t("или выберите режим по ПИН-коду.")}</p>
        ) : null}

        {medicAccess === "pin" ? (
          <div className="space-y-3 rounded-2xl border border-rule bg-paper p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">{t("Не пишите ПИН на самой наклейке.")}</p>
              <span
                className={`sticker-badge text-xs ${
                  hasPin ? "border-success/35 bg-success-soft text-ink" : "border-rule bg-paper text-muted"
                }`}
              >
                {hasPin ? t("ПИН задан") : t("ПИН не задан")}
              </span>
            </div>

            <div className="max-w-xs">
              <Field
                id={id("pinInput")}
                label={hasPin ? t("Новый ПИН") : t("ПИН (6–8 цифр)")}
                hint={hasPin ? t("Оставьте пустым, чтобы не менять.") : undefined}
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
            </div>
          </div>
        ) : null}
      </div>}

      <div className="border-t border-rule pt-5">
        <Field
          id={id("seizureTimer")}
          label={t("Таймер приступа")}
          hint={t("Секундомер и кнопка вызова 103 прямо на карточке. Порог не больше 5 минут; меньше — только если так советует ваш врач.")}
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
            <option value="">{t("Выключен")}</option>
            {SEIZURE_MINUTES_OPTIONS.map((m) => (
              <option key={m} value={m}>{t("Вызывать 103 после") + " "}{m}{" " + t("мин")}{m === DEFAULT_SEIZURE_MINUTES ? t("(обычно)") : ""}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className="space-y-2.5 border-t border-rule pt-5">
        <legend className="text-sm font-bold text-ink">{t("Картинки для общения")}</legend>
        <p className="text-sm text-muted">{labels.voice.ownerHint}</p>
        <div className="grid gap-2.5 min-[440px]:grid-cols-2 sm:grid-cols-3">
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
              <span className="min-w-0">{labels.items[item]}</span>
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
          <span className="text-sm font-semibold text-ink">{t("Я — сам этот человек или законный представитель и согласен с")}{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="font-extrabold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >{t("политикой конфиденциальности")}</Link>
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
