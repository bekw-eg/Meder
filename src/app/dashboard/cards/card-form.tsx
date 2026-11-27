"use client";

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
  const errors = state.errors ?? {};
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const errorCount = Object.keys(errors).length;

  function invalid(name: string) {
    return errors[name]
      ? { "aria-invalid": true as const, "aria-describedby": `${id(name)}-error` }
      : {};
  }

  return (
    <form
      noValidate
      className="space-y-8"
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

      <section aria-labelledby={id("main")} className="space-y-4">
        <h2 id={id("main")} className="text-xl font-bold">
          Основное — видят все
        </h2>
        <Field id={id("personName")} label="Имя человека" error={errors.personName}>
          <input
            id={id("personName")}
            name="personName"
            required
            maxLength={LIMITS.personName}
            defaultValue={initial.personName}
            className={inputStyles}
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
            className={inputStyles}
            {...invalid("summary")}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={id("doList")} label="Что делать" hint="Каждый пункт с новой строки, до 10." error={errors.doList}>
            <textarea id={id("doList")} name="doList" rows={5} defaultValue={initial.doList} className={inputStyles} {...invalid("doList")} />
          </Field>
          <Field id={id("dontList")} label="Чего не делать" hint="Каждый пункт с новой строки, до 10." error={errors.dontList}>
            <textarea id={id("dontList")} name="dontList" rows={5} defaultValue={initial.dontList} className={inputStyles} {...invalid("dontList")} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={id("birthYear")} label="Год рождения" hint="Необязательно." error={errors.birthYear}>
            <input
              id={id("birthYear")}
              name="birthYear"
              inputMode="numeric"
              maxLength={4}
              placeholder="2017"
              defaultValue={initial.birthYear}
              className={inputStyles}
              {...invalid("birthYear")}
            />
          </Field>
          <label className="flex items-start gap-3 self-end rounded-xl border-2 border-line p-3">
            <input type="checkbox" name="showBirthYear" defaultChecked={initial.showBirthYear} className="mt-1 size-5 accent-brand" />
            <span>Показывать год рождения всем (иначе — только медику)</span>
          </label>
        </div>
      </section>

      <section aria-labelledby={id("contacts")} className="space-y-4">
        <div>
          <h2 id={id("contacts")} className="text-xl font-bold">
            Кому звонить
          </h2>
          <p className="text-muted">
            Первый контакт — главный: его кнопку «Позвонить» видят все. Остальные
            видит только медик.
          </p>
        </div>
        {errors.contacts ? <p className="font-semibold text-danger-strong">{errors.contacts}</p> : null}
        <ol className="space-y-3">
          {contacts.map((contact, i) => (
            <li key={i} className="rounded-2xl border-2 border-line p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{i === 0 ? "Главный контакт" : `Контакт ${i + 1}`}</p>
                {contacts.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3 text-sm"
                    onClick={() => setContacts(contacts.filter((_, j) => j !== i))}
                  >
                    Удалить
                  </Button>
                ) : null}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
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
                        className={inputStyles}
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
          <Button type="button" variant="secondary" onClick={() => setContacts([...contacts, { name: "", relation: "", phone: "" }])}>
            + Добавить контакт
          </Button>
        ) : null}
      </section>

      <section aria-labelledby={id("flags")} className="space-y-4">
        <div>
          <h2 id={id("flags")} className="text-xl font-bold">
            Медицинские метки
          </h2>
          <p className="text-muted">
            Пишите только то, что поможет в экстренной ситуации. По умолчанию метку
            видит только медик по ПИН-коду.
          </p>
        </div>
        {errors.flags ? <p className="font-semibold text-danger-strong">{errors.flags}</p> : null}
        <ol className="space-y-3">
          {flags.map((flag, i) => (
            <li key={i} className="rounded-2xl border-2 border-line p-4">
              <div className="grid gap-3 sm:grid-cols-2">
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
              <div className="mt-3">
                <Field id={id(`flags.${i}.note`)} label="Пояснение" error={errors[`flags.${i}.note`]}>
                  <textarea
                    id={id(`flags.${i}.note`)}
                    rows={2}
                    maxLength={LIMITS.flagNote}
                    value={flag.note}
                    onChange={(e) => setFlags(flags.map((f, j) => (j === i ? { ...f, note: e.target.value } : f)))}
                    className={inputStyles}
                    {...invalid(`flags.${i}.note`)}
                  />
                </Field>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="mt-2 min-h-10 px-3 text-sm"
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

      <section aria-labelledby={id("pin")} className="space-y-4">
        <div>
          <h2 id={id("pin")} className="text-xl font-bold">
            ПИН-код для медика
          </h2>
          <p className="text-muted">
            4–8 цифр. Сообщите его врачу заранее или напишите на браслете. Мы храним
            только зашифрованный хэш — восстановить ПИН нельзя, только задать новый.
          </p>
        </div>
        <p className="font-semibold">{initial.hasPin ? "ПИН задан." : "ПИН пока не задан — медицинские метки уровня «медик» никто не увидит."}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={id("pinInput")} label={initial.hasPin ? "Новый ПИН" : "ПИН"} hint={initial.hasPin ? "Оставьте пустым, чтобы не менять." : undefined} error={errors.pin}>
            <input
              id={id("pinInput")}
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={8}
              className={inputStyles}
              {...invalid("pin")}
            />
          </Field>
          {initial.hasPin ? (
            <label className="flex items-start gap-3 self-end rounded-xl border-2 border-line p-3">
              <input type="checkbox" name="removePin" className="mt-1 size-5 accent-brand" />
              <span>Убрать ПИН</span>
            </label>
          ) : null}
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-surface p-4">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="consent"
            className="mt-1 size-5 shrink-0 accent-brand"
            {...invalid("consent")}
          />
          <span>
            Я — сам этот человек, его родитель или законный представитель. Я
            согласен(на), что эти данные хранятся в Meder и показываются по QR-коду
            так, как указано выше. Подробнее — в{" "}
            <Link href="/privacy" target="_blank" className="font-semibold text-brand-strong underline underline-offset-4">
              политике конфиденциальности
            </Link>
            .
          </span>
        </label>
        {errors.consent ? (
          <p id={`${id("consent")}-error`} className="font-semibold text-danger-strong">
            {errors.consent}
          </p>
        ) : null}
      </section>

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Сохраняем…" : submitLabel}
      </Button>
    </form>
  );
}
