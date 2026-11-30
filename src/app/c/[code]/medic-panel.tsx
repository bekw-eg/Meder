"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CardView, MedicalFlagType } from "@/lib/card-view";
import { telHref } from "@/lib/card-view";
import { fmt, type Locale } from "@/lib/i18n";
import { birthDateWithAge } from "@/lib/i18n/format";
import type { Dictionary, MedicLabels } from "@/lib/i18n/dictionaries";
import { inputStyles } from "@/components/ui";
import { PhoneIcon, ShieldIcon } from "./icons";

type State =
  | { status: "closed" }
  | { status: "open"; error?: string }
  | { status: "loading" }
  | { status: "unlocked"; view: CardView };

type FlagLabels = Record<MedicalFlagType, string>;

export function MedicPanel({
  code,
  locale,
  labels,
  cardLabels,
  flagLabels,
  demo,
}: {
  code: string;
  locale: Locale;
  labels: MedicLabels;
  cardLabels: Dictionary["card"];
  flagLabels: FlagLabels;
  demo?: { pin: string; view: CardView };
}) {
  const [state, setState] = useState<State>({ status: "closed" });
  const inputRef = useRef<HTMLInputElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const errorId = useId();

  async function submit(formData: FormData) {
    const pin = String(formData.get("pin") ?? "").trim();
    if (!/^[0-9]{4,8}$/.test(pin)) {
      setState({ status: "open", error: labels.errors.bad_request });
      return;
    }

    if (demo) {
      if (pin === demo.pin) {
        setState({ status: "unlocked", view: demo.view });
        return;
      }
      if (inputRef.current) inputRef.current.value = "";
      setState({ status: "open", error: labels.errors.wrong_pin });
      requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }

    setState({ status: "loading" });
    try {
      const res = await fetch(`/c/${encodeURIComponent(code)}/medic`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as { view?: CardView; error?: string };
      if (res.ok && body.view) {
        setState({ status: "unlocked", view: body.view });
        return;
      }
      if (inputRef.current) inputRef.current.value = "";
      setState({
        status: "open",
        error: errorText(labels, body.error),
      });
    } catch {
      setState({ status: "open", error: labels.errors.network });
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  if (state.status === "unlocked") {
    return (
      <MedicDetails
        view={state.view}
        locale={locale}
        labels={labels}
        cardLabels={cardLabels}
        flagLabels={flagLabels}
      />
    );
  }

  if (state.status === "closed") {
    return (
      <button
        ref={openButtonRef}
        type="button"
        onClick={() => {
          setState({ status: "open" });
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="sticker-btn sticker-btn-secondary min-h-16 w-full px-5 py-3 text-lg font-extrabold sm:text-xl"
      >
        <ShieldIcon />
        <span>{labels.open}</span>
      </button>
    );
  }

  const error = state.status === "open" ? state.error : undefined;
  const loading = state.status === "loading";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit(new FormData(e.currentTarget));
      }}
      className="sticker-card p-5"
      noValidate
    >
      <label htmlFor={inputId} className="font-display block text-lg text-ink">
        {labels.label}
      </label>
      <p className="mt-1 text-sm font-medium text-muted">{labels.hint}</p>
      <input
        ref={inputRef}
        id={inputId}
        name="pin"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        pattern="[0-9]*"
        maxLength={8}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        disabled={loading}
        className={`${inputStyles} mt-3 min-h-14 px-4 text-2xl font-bold tracking-[0.3em]`}
      />
      {error ? (
        <p id={errorId} role="alert" className="mt-2.5 text-sm font-bold text-danger-strong">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row-reverse">
        <button
          type="submit"
          disabled={loading}
          className="sticker-btn sticker-btn-ink min-h-14 flex-1 text-lg font-extrabold"
        >
          {loading ? labels.loading : labels.submit}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setState({ status: "closed" });
            requestAnimationFrame(() => openButtonRef.current?.focus());
          }}
          className="sticker-btn sticker-btn-ghost min-h-14 px-5 text-base font-bold"
        >
          {labels.cancel}
        </button>
      </div>
    </form>
  );
}

function MedicDetails({
  view,
  locale,
  labels,
  cardLabels,
  flagLabels,
}: {
  view: CardView;
  locale: Locale;
  labels: MedicLabels;
  cardLabels: Dictionary["card"];
  flagLabels: FlagLabels;
}) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    sectionRef.current?.focus();
  }, []);

  const birthInfo = view.birthDate
    ? fmt(labels.birthDate, { date: birthDateWithAge(locale, cardLabels, view.birthDate) })
    : view.birthYear
      ? fmt(labels.birthYear, { year: view.birthYear })
      : null;

  return (
    <section
      aria-labelledby="medic-title"
      className="rounded-2xl border-[1.5px] border-success/35 bg-success-soft p-5 shadow-xs"
      tabIndex={-1}
      ref={sectionRef}
    >
      <div className="flex items-start gap-4">
        {view.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- подписанный URL приватного бакета
          <img
            src={view.photoUrl}
            alt={fmt(cardLabels.photoAlt, { name: view.personName })}
            className="size-20 shrink-0 rounded-2xl border border-rule bg-surface object-cover"
          />
        ) : null}
        <div className="min-w-0">
          <h2 id="medic-title" className="font-display text-xl text-ink">
            {labels.resultTitle}
          </h2>
          {birthInfo ? <p className="mt-1.5 font-bold text-ink">{birthInfo}</p> : null}
        </div>
      </div>

      {view.flags.length > 0 ? (
        <ul className="mt-4 space-y-2.5">
          {view.flags.map((flag, i) => (
            <li key={`${flag.type}-${i}`} className="sticker-card p-3.5">
              <p className="font-bold text-ink">{flagLabels[flag.type]}</p>
              {flag.note ? <p className="mt-0.5 text-ink-2">{flag.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 font-semibold">{labels.noFlags}</p>
      )}

      {view.contacts.length > 0 ? (
        <>
          <h3 className="font-display mt-5 text-base text-ink">{labels.allContacts}</h3>
          <ul className="mt-2.5 space-y-2.5">
            {view.contacts.map((c, i) => (
              <li key={`${c.phone}-${i}`}>
                <a
                  href={telHref(c.phone)}
                  className="sticker-btn sticker-btn-secondary min-h-14 w-full justify-start rounded-[16px] px-4 py-2.5 text-left font-bold"
                >
                  <PhoneIcon className="size-5 shrink-0" />
                  <span className="min-w-0 break-words">
                    {c.name}
                    {c.relation ? ` (${c.relation})` : ""} — {c.phone}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** Текст ошибки по коду ответа сервера; неизвестный код — общая ошибка. */
function errorText(labels: MedicLabels, code: string | undefined): string {
  const known = labels.errors as Record<string, string>;
  return (code && known[code]) || labels.errors.generic;
}
