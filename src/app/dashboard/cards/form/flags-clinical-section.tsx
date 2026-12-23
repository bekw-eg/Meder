"use client";

import { useOwnerLocale, useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState } from "react";
import { Button, Field, inputStyles } from "@/components/ui";
import type { MedicalFlagType } from "@/lib/card-view";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { FLAG_TYPES, LIMITS, sanitizeWeightInput, type FieldErrors } from "@/lib/validation/card";

export interface FlagDraft {
  id?: string;
  type: MedicalFlagType;
  note: string;
  visible_level: "public" | "medic";
}

function autoGrow(el: HTMLTextAreaElement, minHeight: number) {
  el.style.height = "auto";
  el.style.height = `${Math.max(minHeight, el.scrollHeight)}px`;
}

export function FlagsClinicalSection({
  id,
  flags,
  ownerFlags,
  weightKg,
  medications,
  rescueMeds,
  errors,
  onFlagsChange,
  onWeightChange,
  onMedicationsChange,
  onRescueMedsChange,
}: {
  id: (name: string) => string;
  flags: FlagDraft[];
  /** Сохранённые метки, если правит «Второй родитель»: видимость он не меняет. */
  ownerFlags?: FlagDraft[];
  weightKg: string;
  medications: string;
  rescueMeds: string;
  errors: FieldErrors;
  onFlagsChange: (next: FlagDraft[]) => void;
  onWeightChange: (v: string) => void;
  onMedicationsChange: (v: string) => void;
  onRescueMedsChange: (v: string) => void;
}) {
  const t = useOwnerTranslator();
  const labels = getDictionary(useOwnerLocale()).flags;
  const [weightTouched, setWeightTouched] = useState(false);

  const parsedWeight = weightKg.trim() === "" ? null : Number(weightKg.replace(",", "."));
  const clientWeightError =
    weightTouched && parsedWeight !== null && (Number.isNaN(parsedWeight) || parsedWeight < 1 || parsedWeight > 250)
      ? t("Укажите вес от 1 до 250 кг")
      : undefined;
  const weightError = errors.weightKg ?? clientWeightError;

  /** То же правило применяет база: метка без изменения типа сохраняет видимость, остальные видит только медик. */
  const isPublic = (flag: FlagDraft) => ownerFlags
    ? ownerFlags.some((f) => f.id === flag.id && f.type === flag.type && f.visible_level === "public")
    : flag.visible_level === "public";

  function invalid(path: string, hasErr = Boolean(errors[path])) {
    return hasErr ? { "aria-invalid": true as const, "aria-describedby": `${id(path)}-error` } : {};
  }

  return (
    <section aria-labelledby={id("flags")} className="space-y-4">
      <div className="border-b border-rule pb-4">
        <h2 id={id("flags")} className="sr-only">{t("Медицинские метки")}</h2>
        <p className="mt-1 text-sm font-medium text-muted">{ownerFlags
          ? t("Видимость меток меняет владелец. Новые метки и метки с другим типом видит только медик.")
          : t("По умолчанию видны медику. Жизненно важное (аллергию, кардиостимулятор) можно открыть всем.")}</p>
      </div>

      {errors.flags ? <p className="font-bold text-danger-strong">{errors.flags}</p> : null}

      <ol className="space-y-4">
        {flags.map((flag, i) => (
          <li key={i} className="rounded-2xl border border-rule bg-paper p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={id(`flags.${i}.type`)} label={t("Тип")} error={errors[`flags.${i}.type`]}>
                <select
                  id={id(`flags.${i}.type`)}
                  value={flag.type}
                  onChange={(e) =>
                    onFlagsChange(flags.map((f, j) => (j === i ? { ...f, type: e.target.value as MedicalFlagType } : f)))
                  }
                  className={inputStyles}
                >
                  {FLAG_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {labels[type]}
                    </option>
                  ))}
                </select>
              </Field>
              {ownerFlags ? <div>
                <p className="text-sm font-bold">{t("Кто видит")}</p>
                <p className="mt-2 font-semibold">{t(isPublic(flag) ? "Все сразу (жизненно важное)" : "Только медик")}</p>
              </div> : <Field id={id(`flags.${i}.visible`)} label={t("Кто видит")}>
                <select
                  id={id(`flags.${i}.visible`)}
                  value={flag.visible_level}
                  onChange={(e) =>
                    onFlagsChange(
                      flags.map((f, j) =>
                        j === i ? { ...f, visible_level: e.target.value as "public" | "medic" } : f,
                      ),
                    )
                  }
                  className={inputStyles}
                >
                  <option value="medic">{t("Только медик")}</option>
                  <option value="public">{t("Все сразу (жизненно важное)")}</option>
                </select>
              </Field>}
            </div>
            <div className="mt-4">
              <Field id={id(`flags.${i}.note`)} label={t("Пояснение")} error={errors[`flags.${i}.note`]}>
                <textarea
                  id={id(`flags.${i}.note`)}
                  rows={2}
                  maxLength={LIMITS.flagNote}
                  value={flag.note}
                  onInput={(e) => autoGrow(e.currentTarget, 76)}
                  onChange={(e) => onFlagsChange(flags.map((f, j) => (j === i ? { ...f, note: e.target.value } : f)))}
                  className={`${inputStyles} min-h-[4.75rem] resize-none overflow-hidden leading-relaxed`}
                  {...invalid(`flags.${i}.note`)}
                />
              </Field>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="mt-3 min-h-10 px-3.5 py-1.5 text-sm"
              onClick={() => onFlagsChange(flags.filter((_, j) => j !== i))}
            >{t("Удалить метку")}</Button>
          </li>
        ))}
      </ol>

      {flags.length < LIMITS.flags ? (
        <Button
          type="button"
          variant="secondary"
          onClick={() => onFlagsChange([...flags, { type: "autism", note: "", visible_level: "medic" }])}
        >{t("+ Добавить метку")}</Button>
      ) : null}

      {/* Клинические детали для врача скорой (всегда скрыты от случайного взгляда) */}
      <div className="space-y-4 border-t border-rule pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base text-ink sm:text-lg">{t("Данные для врача скорой")}</h3>
          <span className="sticker-badge border-accent/30 bg-brand-soft text-xs text-accent-deep">{t("Видит только медик")}</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field id={id("weightKg")} label={t("Вес (кг)")} error={weightError}>
            <input
              id={id("weightKg")}
              name="weightKg"
              type="text"
              inputMode="decimal"
              maxLength={5}
              placeholder="28"
              value={weightKg}
              onChange={(e) => onWeightChange(sanitizeWeightInput(e.target.value))}
              onBlur={() => setWeightTouched(true)}
              className={`${inputStyles} tabular-nums`}
              {...invalid("weightKg", Boolean(weightError))}
            />
          </Field>

          <div className="sm:col-span-2">
            <Field id={id("rescueMeds")} label={t("Экстренный препарат с собой")} error={errors.rescueMeds}>
              <input
                id={id("rescueMeds")}
                name="rescueMeds"
                type="text"
                maxLength={LIMITS.rescueMeds}
                placeholder={t("В кармане рюкзака — Буколам 5 мг / ЭпиПен")}
                value={rescueMeds}
                onChange={(e) => onRescueMedsChange(e.target.value)}
                className={inputStyles}
                {...invalid("rescueMeds")}
              />
            </Field>
          </div>
        </div>

        <Field id={id("medications")} label={t("Постоянные лекарства")} error={errors.medications}>
          <textarea
            id={id("medications")}
            name="medications"
            rows={2}
            maxLength={LIMITS.medications}
            value={medications}
            onChange={(e) => onMedicationsChange(e.target.value)}
            placeholder={t("Например: Леветирацетам 250 мг 2 раза в день")}
            className={`${inputStyles} min-h-[4.75rem] leading-relaxed`}
            {...invalid("medications")}
          />
        </Field>
      </div>
    </section>
  );
}
