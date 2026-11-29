"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { startTransition, useActionState, useId, useState } from "react";
import { FLAG_LABELS, type MedicalFlagType } from "@/lib/card-view";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { FLAG_TYPES, LIMITS } from "@/lib/validation/card";
import type { CardFormState } from "./actions";

export interface CardFormInitial {
  personName: string;
  birthYear: string;
  summary: string;
  doList: string;
  dontList: string;
  showBirthYear: boolean;
  hasPin: boolean;
  flags: { type: MedicalFlagType; note: string; visible_level: "public" | "medic" }[];
  contacts: { name: string; relation: string; phone: string }[];
}

export const EMPTY_CARD: CardFormInitial = {
  personName: "",
  birthYear: "",
  summary: "",
  doList: "",
  dontList: "",
  showBirthYear: false,
  hasPin: false,
  flags: [],
  contacts: [{ name: "", relation: "", phone: "" }],
};

type Action = (state: CardFormState, formData: FormData) => Promise<CardFormState>;

function passportMrzLine(name: string, birthYear: string) {
  const cleanName = name
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "<")
    .replace(/[^A-ZА-ЯЁҚҒҢӨҰҮҺІ0-9<]/g, "");
  const year = birthYear.trim().replace(/[^0-9]/g, "").slice(0, 4) || "XXXX";
  const base = `P<KAZ<MEDER<<${cleanName || "PERSON"}`;
  return `${base.padEnd(32, "<").slice(0, 32)}<<${year}`;
}

export function CardForm({
  action,
  initial,
  submitLabel,
}: {
  action: Action;
  initial: CardFormInitial;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState<CardFormState, FormData>(action, {});
  const [flags, setFlags] = useState(initial.flags);
  const [contacts, setContacts] = useState(initial.contacts);
  const [previewName, setPreviewName] = useState(initial.personName);
  const [previewYear, setPreviewYear] = useState(initial.birthYear);
  const [pinLength, setPinLength] = useState(0);
  const [removePinChecked, setRemovePinChecked] = useState(false);

  const errors = state.errors ?? {};
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const errorCount = Object.keys(errors).length;

  const pinActive = (initial.hasPin && !removePinChecked) || pinLength >= 4;
  const monogram = previewName.trim().slice(0, 1).toUpperCase() || "?";

  function invalid(name: string) {
    return errors[name]
      ? { "aria-invalid": true as const, "aria-describedby": `${id(name)}-error` }
      : {};
  }

  return (
    <form
      noValidate
      className="space-y-6"
      // Без автоматического сброса формы React: при ошибке ввод не теряется.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      <input type="hidden" name="flags" value={JSON.stringify(flags)} />
      <input type="hidden" name="contacts" value={JSON.stringify(contacts)} />

      {errorCount > 0 ? (
        <Alert>
          {errors.form ?? "Проверьте поля, отмеченные ниже."}
        </Alert>
      ) : null}

      <div className="passport-sheet">
        {/* Passport Cover Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-ink bg-ink px-5 py-3.5 text-paper sm:px-7">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="inline-block size-3 rounded-full bg-accent" />
            <span className="font-display text-sm tracking-wide sm:text-base">MEDER · ПАСПОРТ ПОМОЩИ</span>
          </div>
          <span
            style={{ "--tilt": "2deg" } as CSSProperties}
            className="sticker-badge bg-accent-2 text-xs text-ink"
          >
            KZ · QR ID
          </span>
        </div>

        <div className="space-y-8 p-5 sm:p-7">
          {/* Top Passport Identity Block: Portrait Box + 3 Underlined Rows */}
          <section aria-labelledby={id("main")} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id={id("main")} className="font-display text-lg text-ink sm:text-xl">
                Основное — видят все
              </h2>
              <span className="text-xs font-extrabold uppercase text-muted">Раздел I · Публичный лист</span>
            </div>

            <div className="grid items-start gap-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
              {/* Top-left Portrait Frame */}
              <div aria-hidden="true" className="mx-auto w-40 sm:mx-0 sm:w-full">
                <div className="passport-photo-box flex flex-col items-center justify-between p-3">
                  {/* Corner crop ticks */}
                  <span className="absolute left-2 top-2 size-3 border-l-2 border-t-2 border-ink" />
                  <span className="absolute right-2 top-2 size-3 border-r-2 border-t-2 border-ink" />
                  <span className="absolute bottom-2 left-2 size-3 border-b-2 border-l-2 border-ink" />
                  <span className="absolute bottom-2 right-2 size-3 border-b-2 border-r-2 border-ink" />

                  <span className="self-end text-[11px] font-extrabold uppercase text-muted">ID</span>

                  <div className="flex flex-col items-center justify-center py-2">
                    <span className="font-display flex size-20 items-center justify-center rounded-full border-[2.5px] border-ink bg-paper-3 text-4xl text-ink shadow-[3px_3px_0_var(--color-ink)]">
                      {monogram}
                    </span>
                  </div>

                  <span className="rounded-full border border-ink bg-paper-3 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-ink">
                    ФОТО / ID
                  </span>

                  <span
                    style={{ "--tilt": "-6deg" } as CSSProperties}
                    className="sticker-badge sticker-pink absolute -bottom-2.5 -right-2.5 border-2 border-white px-2.5 py-0.5 text-[11px] text-accent-ink shadow-[0_0_0_2px_var(--color-ink),2px_3px_0_var(--color-ink)]"
                  >
                    MEDER
                  </span>
                </div>
              </div>

              {/* Top-right 3 Underlined Passport Rows */}
              <div className="space-y-4">
                <Field id={id("personName")} label="Имя человека" error={errors.personName}>
                  <input
                    id={id("personName")}
                    name="personName"
                    required
                    maxLength={LIMITS.personName}
                    defaultValue={initial.personName}
                    onChange={(e) => setPreviewName(e.target.value)}
                    placeholder="Например: Арман"
                    className="passport-line-input text-lg font-extrabold sm:text-xl"
                    {...invalid("personName")}
                  />
                </Field>

                <Field
                  id={id("summary")}
                  label="Главное в 1–2 фразах"
                  hint="Это первое, что прочитает человек рядом. Например: «У меня аутизм, я почти не говорю. Если я один — я потерялся»."
                  error={errors.summary}
                >
                  <textarea
                    id={id("summary")}
                    name="summary"
                    rows={3}
                    maxLength={LIMITS.summary}
                    defaultValue={initial.summary}
                    className="passport-ruled-textarea"
                    {...invalid("summary")}
                  />
                </Field>

                <div className="grid items-end gap-4 sm:grid-cols-2">
                  <Field id={id("birthYear")} label="Год рождения" hint="Необязательно." error={errors.birthYear}>
                    <input
                      id={id("birthYear")}
                      name="birthYear"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="2017"
                      defaultValue={initial.birthYear}
                      onChange={(e) => setPreviewYear(e.target.value)}
                      className="passport-line-input font-bold"
                      {...invalid("birthYear")}
                    />
                  </Field>
                  <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-[14px] border-2 border-ink bg-paper p-3 text-sm font-semibold text-ink shadow-[2px_3px_0_var(--color-ink)]">
                    <input
                      type="checkbox"
                      name="showBirthYear"
                      defaultChecked={initial.showBirthYear}
                      className="mt-0.5 size-5 shrink-0 accent-accent"
                    />
                    <span>Показывать год рождения всем (иначе — только медику)</span>
                  </label>
                </div>
              </div>
            </div>
          </section>

          <hr className="sticker-rule border-0" />

          {/* Middle Ruled Passport Pages: Do & Don't */}
          <section aria-label="Инструкции поведения" className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-[16px] border-2 border-ink bg-paper p-4 shadow-[3px_4px_0_var(--color-ink)]">
              <div className="mb-2 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-flex size-6 items-center justify-center rounded-full border-2 border-ink bg-accent-2 text-xs font-black text-ink"
                >
                  ✓
                </span>
                <span className="text-xs font-extrabold uppercase text-muted">Рекомендовано</span>
              </div>
              <Field id={id("doList")} label="Что делать" hint="Каждый пункт с новой строки, до 10." error={errors.doList}>
                <textarea
                  id={id("doList")}
                  name="doList"
                  rows={5}
                  defaultValue={initial.doList}
                  className="passport-ruled-textarea"
                  {...invalid("doList")}
                />
              </Field>
            </div>

            <div className="rounded-[16px] border-2 border-ink bg-danger-soft/65 p-4 shadow-[3px_4px_0_var(--color-ink)]">
              <div className="mb-2 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-flex size-6 items-center justify-center rounded-full border-2 border-ink bg-danger text-xs font-black text-accent-ink"
                >
                  ✕
                </span>
                <span className="text-xs font-extrabold uppercase text-danger-strong">Запрещено</span>
              </div>
              <Field
                id={id("dontList")}
                label="Чего не делать"
                hint="Каждый пункт с новой строки, до 10."
                error={errors.dontList}
              >
                <textarea
                  id={id("dontList")}
                  name="dontList"
                  rows={5}
                  defaultValue={initial.dontList}
                  className="passport-ruled-textarea"
                  {...invalid("dontList")}
                />
              </Field>
            </div>
          </section>

          <hr className="sticker-rule border-0" />

          {/* Contacts Section */}
          <section aria-labelledby={id("contacts")} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id={id("contacts")} className="font-display text-lg text-ink sm:text-xl">
                  Кому звонить
                </h2>
                <p className="mt-1 text-sm font-medium text-muted">
                  Первый контакт — главный: его кнопку «Позвонить» видят все. Остальные
                  видит только медик.
                </p>
              </div>
              <span className="text-xs font-extrabold uppercase text-muted">Раздел II · Связь</span>
            </div>

            {errors.contacts ? <p className="font-bold text-danger-strong">{errors.contacts}</p> : null}

            <ol className="space-y-4">
              {contacts.map((contact, i) => (
                <li key={i} className="sticker-card sticker-hover bg-paper p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="inline-flex size-7 items-center justify-center rounded-full border-2 border-ink bg-accent-2 text-xs font-black text-ink"
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <p className="font-extrabold text-ink">{i === 0 ? "Главный контакт" : `Контакт ${i + 1}`}</p>
                    </div>
                    {contacts.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-10 px-3.5 py-1.5 text-sm"
                        onClick={() => setContacts(contacts.filter((_, j) => j !== i))}
                      >
                        Удалить
                      </Button>
                    ) : null}
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    {(
                      [
                        ["name", "Имя", "Айгерим", "given-name"],
                        ["relation", "Кем приходится", "мама", "off"],
                        ["phone", "Телефон", "+7 700 000 00 00", "tel"],
                      ] as const
                    ).map(([key, label, placeholder, autoComplete]) => {
                      const path = `contacts.${i}.${key}`;
                      return (
                        <Field key={key} id={id(path)} label={label} error={errors[path]}>
                          <input
                            id={id(path)}
                            type={key === "phone" ? "tel" : "text"}
                            autoComplete={autoComplete}
                            placeholder={placeholder}
                            value={contact[key]}
                            onChange={(e) =>
                              setContacts(contacts.map((c, j) => (j === i ? { ...c, [key]: e.target.value } : c)))
                            }
                            className="passport-line-input"
                            {...invalid(path)}
                          />
                        </Field>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ol>

            {contacts.length < LIMITS.contacts ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setContacts([...contacts, { name: "", relation: "", phone: "" }])}
              >
                + Добавить контакт
              </Button>
            ) : null}
          </section>

          <hr className="sticker-rule border-0" />

          {/* Medical Flags Section */}
          <section aria-labelledby={id("flags")} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id={id("flags")} className="font-display text-lg text-ink sm:text-xl">
                  Медицинские метки
                </h2>
                <p className="mt-1 text-sm font-medium text-muted">
                  Пишите только то, что поможет в экстренной ситуации. По умолчанию метку
                  видит только медик по ПИН-коду.
                </p>
              </div>
              <span className="text-xs font-extrabold uppercase text-muted">Раздел III · Медицина</span>
            </div>

            {errors.flags ? <p className="font-bold text-danger-strong">{errors.flags}</p> : null}

            <ol className="space-y-4">
              {flags.map((flag, i) => (
                <li key={i} className="sticker-card sticker-hover bg-paper p-4 sm:p-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id={id(`flags.${i}.type`)} label="Тип" error={errors[`flags.${i}.type`]}>
                      <select
                        id={id(`flags.${i}.type`)}
                        value={flag.type}
                        onChange={(e) =>
                          setFlags(flags.map((f, j) => (j === i ? { ...f, type: e.target.value as MedicalFlagType } : f)))
                        }
                        className={inputStyles}
                      >
                        {FLAG_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {FLAG_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field id={id(`flags.${i}.visible`)} label="Кто видит">
                      <select
                        id={id(`flags.${i}.visible`)}
                        value={flag.visible_level}
                        onChange={(e) =>
                          setFlags(
                            flags.map((f, j) =>
                              j === i ? { ...f, visible_level: e.target.value as "public" | "medic" } : f,
                            ),
                          )
                        }
                        className={inputStyles}
                      >
                        <option value="medic">Только медик (по ПИН)</option>
                        <option value="public">Все, кто отсканировал QR</option>
                      </select>
                    </Field>
                  </div>
                  <div className="mt-4">
                    <Field id={id(`flags.${i}.note`)} label="Пояснение" error={errors[`flags.${i}.note`]}>
                      <textarea
                        id={id(`flags.${i}.note`)}
                        rows={2}
                        maxLength={LIMITS.flagNote}
                        value={flag.note}
                        onChange={(e) => setFlags(flags.map((f, j) => (j === i ? { ...f, note: e.target.value } : f)))}
                        className="passport-ruled-textarea"
                        {...invalid(`flags.${i}.note`)}
                      />
                    </Field>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className="mt-3 min-h-10 px-3.5 py-1.5 text-sm"
                    onClick={() => setFlags(flags.filter((_, j) => j !== i))}
                  >
                    Удалить метку
                  </Button>
                </li>
              ))}
            </ol>

            {flags.length < LIMITS.flags ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setFlags([...flags, { type: "autism", note: "", visible_level: "medic" }])}
              >
                + Добавить метку
              </Button>
            ) : null}
          </section>

          <hr className="sticker-rule border-0" />

          {/* Bottom Passport Seal & Signature Block: Square Stamp Box + PIN + Consent + Signature */}
          <div className="grid items-start gap-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
            {/* Bottom-left Official Square Stamp Box */}
            <div aria-hidden="true" className="mx-auto w-40 sm:mx-0 sm:w-full">
              <div
                className={`passport-stamp-box flex flex-col items-center justify-center p-3 text-center transition-colors ${
                  pinActive ? "bg-accent-2" : "bg-paper"
                }`}
              >
                <svg viewBox="0 0 100 100" className="size-24 text-ink">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="5 3" />
                  <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" strokeWidth="2" />
                  <text x="50" y="45" textAnchor="middle" fontSize="11" fontWeight="900" fill="currentColor">
                    MEDER
                  </text>
                  <text x="50" y="61" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="currentColor">
                    {pinActive ? "PIN · OK" : "NO PIN"}
                  </text>
                </svg>
                <span className="mt-1 text-[11px] font-extrabold uppercase text-ink">
                  {pinActive ? "ЗАЩИЩЕНО" : "ПЕЧАТЬ"}
                </span>
              </div>
            </div>

            <div className="space-y-6">
              <section aria-labelledby={id("pin")} className="space-y-3">
                <div>
                  <h2 id={id("pin")} className="font-display text-lg text-ink sm:text-xl">
                    ПИН-код для медика
                  </h2>
                  <p className="mt-1 text-sm font-medium text-muted">
                    4–8 цифр. Сообщите его врачу заранее или напишите на браслете. Мы храним
                    только зашифрованный хэш — восстановить ПИН нельзя, только задать новый.
                  </p>
                </div>
                <p className="text-sm font-extrabold text-ink">
                  {initial.hasPin
                    ? "ПИН задан."
                    : "ПИН пока не задан — медицинские метки уровня «медик» никто не увидит."}
                </p>
                <div className="grid items-end gap-4 sm:grid-cols-2">
                  <Field
                    id={id("pinInput")}
                    label={initial.hasPin ? "Новый ПИН" : "ПИН"}
                    hint={initial.hasPin ? "Оставьте пустым, чтобы не менять." : undefined}
                    error={errors.pin}
                  >
                    <input
                      id={id("pinInput")}
                      name="pin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={8}
                      onChange={(e) => setPinLength(e.target.value.trim().length)}
                      className="passport-line-input text-lg font-bold tracking-[0.25em]"
                      {...invalid("pin")}
                    />
                  </Field>
                  {initial.hasPin ? (
                    <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-[14px] border-2 border-ink bg-paper p-3 text-sm font-semibold text-ink shadow-[2px_3px_0_var(--color-ink)]">
                      <input
                        type="checkbox"
                        name="removePin"
                        onChange={(e) => setRemovePinChecked(e.target.checked)}
                        className="mt-0.5 size-5 shrink-0 accent-accent"
                      />
                      <span>Убрать ПИН</span>
                    </label>
                  ) : null}
                </div>
              </section>

              <section className="space-y-3 rounded-[16px] border-2 border-ink bg-paper p-4 shadow-[3px_4px_0_var(--color-ink)]">
                <p className="text-xs font-extrabold uppercase text-muted">Подпись владельца</p>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    name="consent"
                    className="mt-1 size-5 shrink-0 accent-accent"
                    {...invalid("consent")}
                  />
                  <span className="text-sm font-semibold text-ink sm:text-base">
                    Я — сам этот человек, его родитель или законный представитель. Я
                    согласен(на), что эти данные хранятся в Meder и показываются по QR-коду
                    так, как указано выше. Подробнее — в{" "}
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
                  <p id={`${id("consent")}-error`} className="text-sm font-bold text-danger-strong">
                    {errors.consent}
                  </p>
                ) : null}

                {/* Decorative passport signature line */}
                <div aria-hidden="true" className="border-t-2 border-ink/40 pt-2">
                  <svg viewBox="0 0 260 28" className="h-6 w-48 text-ink/70" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <path d="M4 20 C24 4, 38 26, 62 12 C78 2, 92 24, 118 14 C138 6, 152 22, 182 12 C202 6, 224 20, 254 11" />
                  </svg>
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Passport Machine-Readable Zone (MRZ) */}
        <div aria-hidden="true" className="passport-mrz px-5 py-3 text-xs sm:px-7 sm:text-sm">
          <div className="truncate">{passportMrzLine(previewName, previewYear)}</div>
          <div className="truncate">MEDER&lt;&lt;EMERGENCY&lt;&lt;QR&lt;&lt;PASSPORT&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-4">
        <Button type="submit" disabled={pending} className="min-h-14 w-full px-8 text-lg sm:w-auto">
          {pending ? "Сохраняем…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
