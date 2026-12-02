"use client";

import { Button, Field, inputStyles } from "@/components/ui";
import { LIMITS, type FieldErrors } from "@/lib/validation/card";

export interface ContactDraft {
  name: string;
  relation: string;
  phone: string;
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
  function invalid(path: string) {
    return errors[path] ? { "aria-invalid": true as const, "aria-describedby": `${id(path)}-error` } : {};
  }

  return (
    <section aria-labelledby={id("contacts")} className="sticker-card space-y-4 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule pb-4">
        <div>
          <h2 id={id("contacts")} className="font-display text-lg text-ink sm:text-xl">
            Кому звонить
          </h2>
          <p className="mt-1 text-sm font-medium text-muted">
            Первый контакт — главный: его кнопку «Позвонить» видят все. Остальные видит только медик.
          </p>
        </div>
      </div>

      {errors.contacts ? <p className="font-bold text-danger-strong">{errors.contacts}</p> : null}

      <ol className="space-y-4">
        {contacts.map((contact, i) => (
          <li key={i} className="rounded-2xl border border-rule bg-paper p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex size-7 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-ink"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="font-bold text-ink">{i === 0 ? "Главный контакт" : `Контакт ${i + 1}`}</p>
              </div>
              {contacts.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-10 px-3.5 py-1.5 text-sm"
                  onClick={() => onChange(contacts.filter((_, j) => j !== i))}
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
                        onChange(contacts.map((c, j) => (j === i ? { ...c, [key]: e.target.value } : c)))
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
        <Button
          type="button"
          variant="secondary"
          onClick={() => onChange([...contacts, { name: "", relation: "", phone: "" }])}
        >
          + Добавить контакт
        </Button>
      ) : null}
    </section>
  );
}
