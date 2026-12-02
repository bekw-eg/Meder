"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CRITICAL_FLAG_TYPES, telHref, type CardView, type MedicAccessMode, type MedicalFlagType } from "@/lib/card-view";
import { fmt, type Locale } from "@/lib/i18n";
import { birthDateWithAge, formatUpdatedDate } from "@/lib/i18n/format";
import type { Dictionary, MedicLabels } from "@/lib/i18n/dictionaries";
import { inputStyles } from "@/components/ui";
import { PhoneIcon, ShieldIcon } from "./icons";

type State =
  | { status: "closed" }
  | { status: "open"; error?: string }
  | { status: "loading" }
  | { status: "unlocked"; view: CardView };

type FlagLabels = Record<MedicalFlagType, string>;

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
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { view?: CardView; error?: string };
  if (res.ok && data.view) return { view: data.view };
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
  const [state, setState] = useState<Exclude<State, { status: "unlocked" }>>({ status: "closed" });
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const textId = useId();
  const t = labels.breakGlass;

  async function confirm() {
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
          disabled={loading}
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
  const [state, setState] = useState<Exclude<State, { status: "unlocked" }>>({ status: "closed" });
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

  const updatedDate = view.updatedAt ? formatUpdatedDate(locale, view.updatedAt) : null;
  const criticalFlags = view.flags.filter((f) => CRITICAL_FLAG_TYPES.has(f.type));
  const regularFlags = view.flags.filter((f) => !CRITICAL_FLAG_TYPES.has(f.type));

  return (
    <section
      aria-labelledby="medic-title"
      className="rounded-2xl border-[1.5px] border-accent/30 bg-brand-soft/60 p-5"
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
        <div className="min-w-0 flex-1">
          <h2 id="medic-title" className="font-display text-xl text-ink">
            {labels.resultTitle}
          </h2>
          {birthInfo ? <p className="mt-1.5 font-bold text-ink">{birthInfo}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            {view.weightKg != null ? (
              <span className="inline-flex rounded-full border border-accent/30 bg-surface px-3 py-1 text-sm font-extrabold text-ink">
                {fmt(labels.weight, { kg: view.weightKg })}
              </span>
            ) : null}
            {updatedDate ? (
              <span className="inline-flex rounded-full border border-rule bg-surface px-3 py-1 text-xs font-semibold text-muted">
                {fmt(labels.updatedAt, { date: updatedDate })}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Критические предупреждения: аллергия и кардиостимулятор всегда сверху и красным */}
      {criticalFlags.length > 0 ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border-[1.5px] border-danger/45 bg-danger-soft p-4"
        >
          <p className="text-xs font-extrabold uppercase tracking-wide text-danger-strong">
            {labels.criticalTitle}
          </p>
          <ul className="mt-2.5 space-y-2">
            {criticalFlags.map((flag, i) => (
              <li key={`${flag.type}-${i}`} className="rounded-xl border border-danger/25 bg-surface p-3">
                <p className="font-extrabold text-danger-strong">{flagLabels[flag.type]}</p>
                {flag.note ? <p className="mt-0.5 font-medium text-ink">{flag.note}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Экстренный препарат с собой и постоянные лекарства */}
      {view.rescueMeds || view.medications ? (
        <div className="mt-4 space-y-2.5">
          {view.rescueMeds ? (
            <div className="rounded-2xl border-[1.5px] border-accent/40 bg-surface p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-accent-deep">
                {labels.rescueMedsTitle}
              </p>
              <p className="mt-1 break-words font-bold text-ink">{view.rescueMeds}</p>
            </div>
          ) : null}
          {view.medications ? (
            <div className="sticker-card p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">
                {labels.medicationsTitle}
              </p>
              <p className="mt-1 break-words font-medium text-ink">{view.medications}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {regularFlags.length > 0 ? (
        <ul className="mt-4 space-y-2.5">
          {regularFlags.map((flag, i) => (
            <li key={`${flag.type}-${i}`} className="sticker-card p-3.5">
              <p className="font-bold text-ink">{flagLabels[flag.type]}</p>
              {flag.note ? <p className="mt-0.5 text-ink-2">{flag.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : criticalFlags.length === 0 && !view.medications && !view.rescueMeds ? (
        <p className="mt-3 font-semibold">{labels.noFlags}</p>
      ) : null}

      {view.contacts.length > 0 ? (
        <>
          <h3 className="font-display mt-5 text-base text-ink">{labels.allContacts}</h3>
          <ul className="mt-2.5 space-y-2.5">
            {view.contacts.map((c, i) => (
              <li key={`${c.phone}-${i}`}>
                <a
                  href={telHref(c.phone)}
                  className="sticker-btn sticker-btn-secondary min-h-14 w-full justify-start rounded-2xl px-4 py-2.5 text-left font-bold"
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
function errorText(labels: MedicLabels, code: string | undefined, fallback = labels.errors.generic): string {
  const known = labels.errors as Record<string, string>;
  return (code && known[code]) || fallback;
}
