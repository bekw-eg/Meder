"use client";

import { useId, useRef, useState } from "react";
import type { CardView } from "@/lib/card-view";
import { FLAG_LABELS, telHref } from "@/lib/card-view";
import { PhoneIcon, ShieldIcon } from "./icons";

type State =
  | { status: "closed" }
  | { status: "open"; error?: string }
  | { status: "loading" }
  | { status: "unlocked"; view: CardView };

const ERRORS: Record<string, string> = {
  wrong_pin: "Код не подошёл. Проверьте цифры и попробуйте ещё раз.",
  too_many_attempts: "Слишком много попыток. Повторите через 15 минут.",
  not_found: "Карточка больше не действует.",
  bad_request: "Введите код из 4–8 цифр.",
};

export function MedicPanel({ code }: { code: string }) {
  const [state, setState] = useState<State>({ status: "closed" });
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  async function submit(formData: FormData) {
    const pin = String(formData.get("pin") ?? "").trim();
    if (!/^[0-9]{4,8}$/.test(pin)) {
      setState({ status: "open", error: ERRORS.bad_request });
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
        error: ERRORS[body.error ?? ""] ?? "Не удалось проверить код. Попробуйте ещё раз.",
      });
    } catch {
      setState({ status: "open", error: "Нет соединения. Попробуйте ещё раз." });
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  if (state.status === "unlocked") {
    return <MedicDetails view={state.view} />;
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
        Я медик — ввести код
      </button>
    );
  }

  const error = state.status === "open" ? state.error : undefined;
  const loading = state.status === "loading";

  return (
    <form action={submit} className="rounded-2xl border-2 border-ink p-4" noValidate>
      <label htmlFor={inputId} className="block text-lg font-bold">
        Код медика
      </label>
      <p className="text-muted">Код сообщает родитель или он указан на браслете.</p>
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
        {loading ? "Проверяем…" : "Открыть медицинские данные"}
      </button>
    </form>
  );
}

function MedicDetails({ view }: { view: CardView }) {
  return (
    <section
      aria-labelledby="medic-title"
      className="rounded-2xl border-2 border-brand bg-brand-soft p-4"
      tabIndex={-1}
      ref={(el) => el?.focus()}
    >
      <h2 id="medic-title" className="text-xl font-bold text-brand-strong">
        Данные для медика
      </h2>
      {view.birthYear ? <p className="mt-1">Год рождения: {view.birthYear}</p> : null}

      {view.flags.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {view.flags.map((flag, i) => (
            <li key={`${flag.type}-${i}`} className="rounded-xl bg-white p-3">
              <p className="font-semibold">{FLAG_LABELS[flag.type]}</p>
              {flag.note ? <p>{flag.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3">Медицинские метки не указаны.</p>
      )}

      {view.contacts.length > 0 ? (
        <>
          <h3 className="mt-4 text-lg font-bold">Все контакты</h3>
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
