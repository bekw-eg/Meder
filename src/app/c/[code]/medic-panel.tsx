"use client";

import { useId, useRef, useState } from "react";
import type { CardView, MedicalFlagType } from "@/lib/card-view";
import { telHref } from "@/lib/card-view";
import { fmt } from "@/lib/i18n";
import type { MedicLabels } from "@/lib/i18n/dictionaries";
import { PhoneIcon, ShieldIcon } from "./icons";

type State =
  | { status: "closed" }
  | { status: "open"; error?: string }
  | { status: "loading" }
  | { status: "unlocked"; view: CardView };

type FlagLabels = Record<MedicalFlagType, string>;

export function MedicPanel({
  code,
  labels,
  flagLabels,
}: {
  code: string;
  labels: MedicLabels;
  flagLabels: FlagLabels;
}) {
  const [state, setState] = useState<State>({ status: "closed" });
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  async function submit(formData: FormData) {
    const pin = String(formData.get("pin") ?? "").trim();
    if (!/^[0-9]{4,8}$/.test(pin)) {
      setState({ status: "open", error: labels.errors.bad_request });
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
    return <MedicDetails view={state.view} labels={labels} flagLabels={flagLabels} />;
  }

  if (state.status === "closed") {
    return (
      <button
        type="button"
        onClick={() => {
          setState({ status: "open" });
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="flex min-h-16 items-center justify-center gap-3 rounded-2xl border-2 border-ink px-5 text-xl font-bold hover:bg-surface"
      >
        <ShieldIcon />
        {labels.open}
      </button>
    );
  }

  const error = state.status === "open" ? state.error : undefined;
  const loading = state.status === "loading";

  return (
    <form action={submit} className="rounded-2xl border-2 border-ink p-4" noValidate>
      <label htmlFor={inputId} className="block text-lg font-bold">
        {labels.label}
      </label>
      <p className="text-muted">{labels.hint}</p>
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
        className="mt-3 block min-h-14 w-full rounded-xl border-2 border-line px-4 text-2xl tracking-[0.3em] focus:border-brand"
      />
      {error ? (
        <p id={errorId} role="alert" className="mt-2 font-semibold text-danger-strong">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={loading}
        className="mt-3 min-h-14 w-full rounded-xl bg-ink px-5 text-lg font-bold text-white disabled:opacity-60"
      >
        {loading ? labels.loading : labels.submit}
      </button>
    </form>
  );
}

function MedicDetails({
  view,
  labels,
  flagLabels,
}: {
  view: CardView;
  labels: MedicLabels;
  flagLabels: FlagLabels;
}) {
  return (
    <section
      aria-labelledby="medic-title"
      className="rounded-2xl border-2 border-brand bg-brand-soft p-4"
      tabIndex={-1}
      ref={(el) => el?.focus()}
    >
      <h2 id="medic-title" className="text-xl font-bold text-brand-strong">
        {labels.resultTitle}
      </h2>
      {view.birthYear ? <p className="mt-1">{fmt(labels.birthYear, { year: view.birthYear })}</p> : null}

      {view.flags.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {view.flags.map((flag, i) => (
            <li key={`${flag.type}-${i}`} className="rounded-xl bg-white p-3">
              <p className="font-semibold">{flagLabels[flag.type]}</p>
              {flag.note ? <p>{flag.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3">{labels.noFlags}</p>
      )}

      {view.contacts.length > 0 ? (
        <>
          <h3 className="mt-4 text-lg font-bold">{labels.allContacts}</h3>
          <ul className="mt-2 space-y-2">
            {view.contacts.map((c, i) => (
              <li key={`${c.phone}-${i}`}>
                <a
                  href={telHref(c.phone)}
                  className="flex min-h-14 items-center gap-3 rounded-xl bg-white px-4 font-semibold hover:bg-surface"
                >
                  <PhoneIcon className="size-5 shrink-0" />
                  <span>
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
