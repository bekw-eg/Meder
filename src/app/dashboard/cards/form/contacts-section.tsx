"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useState } from "react";
import { PhoneInput } from "@/components/phone-input";
import { Button, Field, inputStyles } from "@/components/ui";
import { formatPhoneInput, validatePhone } from "@/lib/phone";
import { LIMITS, type FieldErrors } from "@/lib/validation/card";

export interface ContactDraft {
  name: string;
  relation: string;
  phone: string;
}

/** Текст ошибки номера на языке кабинета. */
export function phoneErrorText(message: string, t: ReturnType<typeof useOwnerTranslator>) {
  return message.startsWith("Не хватает номера:") ? t("Введите полный номер в формате +7 (777) 000-00-00") : t(message);
}

export function ContactsSection({
  id,
  contacts,
  errors,
  onChange,
}: {
  id: (name: string) => string;
  contacts: ContactDraft[];
  errors: FieldErrors;
  onChange: (next: ContactDraft[]) => void;
}) {
  const t = useOwnerTranslator();
  const [touchedPhones, setTouchedPhones] = useState<Record<number, boolean>>({});

  function invalid(path: string, hasError: boolean) {
    return hasError ? { "aria-invalid": true as const, "aria-describedby": `${id(path)}-error` } : {};
  }

  return (
    <section aria-labelledby={id("contacts")} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule pb-4">
        <div>
          <h2 id={id("contacts")} className="sr-only">{t("Кому звонить")}</h2>
          <p className="mt-1 text-sm font-medium text-muted">{t("Первый номер виден всем по QR, остальные — медику.")}</p>
        </div>
      </div>

      {errors.contacts ? <p className="font-bold text-danger-strong">{errors.contacts}</p> : null}

      <ol className="space-y-4">
        {contacts.map((contact, i) => {
          const namePath = `contacts.${i}.name`;
          const relationPath = `contacts.${i}.relation`;
          const phonePath = `contacts.${i}.phone`;

          const formattedPhone = contact.phone ? formatPhoneInput(contact.phone) : "";
          const clientPhoneError =
            touchedPhones[i] && formattedPhone.trim() !== "" ? validatePhone(formattedPhone) : null;
          const phoneValid = formattedPhone.trim() !== "" && validatePhone(formattedPhone) === null;
          // Ответ сервера относится к прошлой попытке: после правки важнее то, что в поле сейчас.
          const phoneError = clientPhoneError ? phoneErrorText(clientPhoneError, t) : phoneValid ? undefined : errors[phonePath];

          return (
            <li key={i} className="rounded-2xl border border-rule bg-paper p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-7 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-ink"
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <p className="font-bold text-ink">{i === 0 ? t("Главный контакт") : t("Контакт {0}", i + 1)}</p>
                </div>
                {contacts.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3.5 py-1.5 text-sm"
                    onClick={() => onChange(contacts.filter((_, j) => j !== i))}
                  >{t("Удалить")}</Button>
                ) : null}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Field id={id(namePath)} label={t("Имя")} error={errors[namePath]}>
                  <input
                    id={id(namePath)}
                    type="text"
                    autoComplete="given-name"
                    placeholder={t("Айгерим")}
                    value={contact.name}
                    onChange={(e) =>
                      onChange(contacts.map((c, j) => (j === i ? { ...c, name: e.target.value } : c)))
                    }
                    className={inputStyles}
                    {...invalid(namePath, Boolean(errors[namePath]))}
                  />
                </Field>

                <Field id={id(relationPath)} label={t("Кем приходится")} error={errors[relationPath]}>
                  <input
                    id={id(relationPath)}
                    type="text"
                    autoComplete="off"
                    placeholder={t("мама")}
                    value={contact.relation}
                    onChange={(e) =>
                      onChange(contacts.map((c, j) => (j === i ? { ...c, relation: e.target.value } : c)))
                    }
                    className={inputStyles}
                    {...invalid(relationPath, Boolean(errors[relationPath]))}
                  />
                </Field>

                <Field
                  id={id(phonePath)}
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <span>{t("Телефон")}</span>
                      {phoneValid ? (
                        <span className="text-xs font-bold text-success" aria-label={t("Номер введён полностью")}>{t("✓ ок")}</span>
                      ) : null}
                    </span>
                  }
                  error={phoneError}
                >
                  <PhoneInput
                    id={id(phonePath)}
                    value={formattedPhone}
                    onValueChange={(nextPhone) =>
                      onChange(contacts.map((c, j) => (j === i ? { ...c, phone: nextPhone } : c)))
                    }
                    onBlur={() => setTouchedPhones((prev) => ({ ...prev, [i]: true }))}
                    {...invalid(phonePath, Boolean(phoneError))}
                  />
                </Field>
              </div>
            </li>
          );
        })}
      </ol>

      {contacts.length < LIMITS.contacts ? (
        <Button
          type="button"
          variant="secondary"
          onClick={() => onChange([...contacts, { name: "", relation: "", phone: "" }])}
        >{t("+ Добавить контакт")}</Button>
      ) : null}
    </section>
  );
}
