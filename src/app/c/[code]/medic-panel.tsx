"use client";

import { useId, useRef, useState } from "react";
import { inputStyles } from "@/components/ui";
import type { CardView, MedicAccessMode } from "@/lib/card-view";
import type { Locale } from "@/lib/i18n";
import type { Dictionary, MedicLabels } from "@/lib/i18n/dictionaries";
import { postJson } from "@/lib/post-json";
import { ShieldIcon } from "./icons";
import { MedicDetails, type FlagLabels } from "./medic-details";

type State =
  | { status: "closed" }
  | { status: "open"; error?: string }
  | { status: "loading" };

interface PanelProps {
  code: string;
  locale: Locale;
  labels: MedicLabels;
  cardLabels: Dictionary["card"];
  flagLabels: FlagLabels;
  mode: MedicAccessMode;
  /** Демо-страница: данные медика без сервера, журнала и уведомлений. */
  demoView?: CardView;
}

export function MedicPanel(props: PanelProps) {
  const [unlocked, setUnlocked] = useState<CardView | null>(null);

  if (unlocked) {
    return (
      <MedicDetails
        view={unlocked}
        locale={props.locale}
        labels={props.labels}
        cardLabels={props.cardLabels}
        flagLabels={props.flagLabels}
      />
    );
  }
  return props.mode === "break_glass" ? (
    <BreakGlassPanel {...props} onUnlock={setUnlocked} />
  ) : (
    <PinPanel {...props} onUnlock={setUnlocked} />
  );
}

/** Ответ сервера на запрос данных медика. */
async function requestView(url: string, body: unknown): Promise<{ view?: CardView; error?: string }> {
  const { ok, data } = await postJson<{ view: CardView; error: string }>(url, body);
  if (ok && data.view) return { view: data.view };
  return { error: data.error ?? "generic" };
}

/**
 * Break-Glass: кнопка → подтверждение → данные. Без кода, но с явным
 * предупреждением, что родитель получит срочное уведомление.
 */
function BreakGlassPanel({
  code,
  labels,
  demoView,
  onUnlock,
}: PanelProps & { onUnlock: (view: CardView) => void }) {
  const [state, setState] = useState<State>({ status: "closed" });
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const textId = useId();
  const t = labels.breakGlass;

  async function confirm() {
    if (state.status === "loading") return;
    if (demoView) {
      onUnlock(demoView);
      return;
    }
    setState({ status: "loading" });
    try {
      const result = await requestView(`/c/${encodeURIComponent(code)}/emergency`, { confirm: true });
      if (result.view) {
        onUnlock(result.view);
        return;
      }
      setState({
        status: "open",
        error: result.error === "generic" ? t.error : errorText(labels, result.error, t.error),
      });
    } catch {
      setState({ status: "open", error: labels.errors.network });
    }
  }

  if (state.status === "closed") {
    return (
      <button
        ref={openButtonRef}
        type="button"
        onClick={() => {
          setState({ status: "open" });
          requestAnimationFrame(() => titleRef.current?.focus());
        }}
        className="sticker-btn sticker-btn-secondary min-h-16 w-full px-5 py-3 text-lg font-extrabold sm:text-xl"
      >
        <ShieldIcon />
        <span>{t.open}</span>
      </button>
    );
  }

  const error = state.status === "open" ? state.error : undefined;
  const loading = state.status === "loading";

  return (
    <section aria-labelledby={titleId} aria-describedby={textId} className="sticker-card p-5">
      <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-display text-lg text-ink">
        {t.title}
      </h2>
      <p id={textId} className="mt-1.5 font-medium text-ink-2">
        {t.text}
      </p>
      {error ? (
        <p role="alert" className="mt-2.5 text-sm font-bold text-danger-strong">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row-reverse">
        <button
          type="button"
          // Не disabled: иначе фокус клавиатуры и экранного диктора теряется.
          aria-disabled={loading}
          onClick={() => void confirm()}
          className="sticker-btn sticker-btn-ink min-h-14 flex-1 text-lg font-extrabold"
        >
          {loading ? t.loading : t.confirm}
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
          {t.cancel}
        </button>
      </div>
    </section>
  );
}

function PinPanel({
  code,
  labels,
  onUnlock,
}: PanelProps & { onUnlock: (view: CardView) => void }) {
  const [state, setState] = useState<State>({ status: "closed" });
  const inputRef = useRef<HTMLInputElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const errorId = useId();

  async function submit(formData: FormData) {
    if (state.status === "loading") return;
    const pin = String(formData.get("pin") ?? "").trim();
    if (!/^[0-9]{4,8}$/.test(pin)) {
      setState({ status: "open", error: labels.errors.bad_request });
      return;
    }

    setState({ status: "loading" });
    try {
      const result = await requestView(`/c/${encodeURIComponent(code)}/medic`, { pin });
      if (result.view) {
        onUnlock(result.view);
        return;
      }
      if (inputRef.current) inputRef.current.value = "";
      setState({ status: "open", error: errorText(labels, result.error) });
    } catch {
      setState({ status: "open", error: labels.errors.network });
    }
    requestAnimationFrame(() => inputRef.current?.focus());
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
        onInput={(e) => {
          e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        readOnly={loading}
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
          aria-disabled={loading}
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

/** Текст ошибки по коду ответа сервера; неизвестный код — общая ошибка. */
function errorText(labels: MedicLabels, code: string | undefined, fallback = labels.errors.generic): string {
  const known = labels.errors as Record<string, string>;
  return (code && known[code]) || fallback;
}
