"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { FLAG_LABELS, type MedicAccessMode, type MedicalFlagType } from "@/lib/card-view";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { FLAG_TYPES, LIMITS } from "@/lib/validation/card";
import { DEFAULT_SEIZURE_MINUTES, SEIZURE_MINUTES_OPTIONS } from "@/lib/seizure";
import { COMMUNICATOR_ITEMS, type CommunicatorItem } from "@/lib/communicator";
import { CARD_TEMPLATES, type CardTemplate } from "@/lib/card-templates";
import { ru } from "@/lib/i18n/dictionaries/ru";
import { CommunicatorIcon } from "@/app/c/[code]/communicator-icons";
import type { CardFormState } from "./actions";

export interface CardFormInitial {
  personName: string;
  birthDate: string;
  birthYear: string;
  photoUrl: string | null;
  summary: string;
  doList: string;
  dontList: string;
  showBirthYear: boolean;
  showPhoto: boolean;
  hasPin: boolean;
  medicAccess: MedicAccessMode;
  /** Порог таймера приступа в минутах; null — таймер выключен. */
  seizureTimer: number | null;
  /** Картинки коммуникатора на карточке; пусто — выключен. */
  communicator: CommunicatorItem[];
  weightKg: string;
  medications: string;
  rescueMeds: string;
  flags: { type: MedicalFlagType; note: string; visible_level: "public" | "medic" }[];
  contacts: { name: string; relation: string; phone: string }[];
}

export const EMPTY_CARD: CardFormInitial = {
  personName: "",
  birthDate: "",
  birthYear: "",
  photoUrl: null,
  summary: "",
  doList: "",
  dontList: "",
  showBirthYear: false,
  showPhoto: false,
  hasPin: false,
  medicAccess: "break_glass",
  seizureTimer: null,
  communicator: [],
  weightKg: "",
  medications: "",
  rescueMeds: "",
  flags: [],
  contacts: [{ name: "", relation: "", phone: "" }],
};

type Action = (state: CardFormState, formData: FormData) => Promise<CardFormState>;

const MEDIC_ACCESS_OPTIONS: { value: MedicAccessMode; title: string; text: string }[] = [
  {
    value: "break_glass",
    title: "Экстренный доступ — рекомендуем",
    text: "Медик нажимает «Я медик» и подтверждает — данные открываются без кода, а вам сразу приходит срочное уведомление в Telegram. Нажать кнопку технически может любой, поэтому каждое такое открытие видно в журнале.",
  },
  {
    value: "pin",
    title: "Только по ПИН-коду",
    text: "Данные откроет только тот, кто знает код. Если врач кода не знает и до вас не дозвонились, он их не увидит.",
  },
];

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const GUIDANCE_MIN_HEIGHT = 132;

function autoGrowElement(el: HTMLTextAreaElement | null, minHeight: number) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.max(minHeight, el.scrollHeight)}px`;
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
  const [birthDateValue, setBirthDateValue] = useState(initial.birthDate);
  const [medicAccess, setMedicAccess] = useState<MedicAccessMode>(initial.medicAccess);
  const [summary, setSummary] = useState(initial.summary);
  const [doList, setDoList] = useState(initial.doList);
  const [dontList, setDontList] = useState(initial.dontList);
  const [seizureTimer, setSeizureTimer] = useState<string>(
    initial.seizureTimer === null ? "" : String(initial.seizureTimer),
  );
  const [communicator, setCommunicator] = useState<CommunicatorItem[]>(initial.communicator);
  const [weightKg, setWeightKg] = useState(initial.weightKg);
  const [medications, setMedications] = useState(initial.medications);
  const [rescueMeds, setRescueMeds] = useState(initial.rescueMeds);
  const [appliedTemplate, setAppliedTemplate] = useState<string | null>(null);

  // Локальное состояние фото-превью и отмены/удаления.
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const birthDateRef = useRef<HTMLInputElement>(null);

  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const guidanceSectionRef = useRef<HTMLElement>(null);
  const doRef = useRef<HTMLTextAreaElement>(null);
  const dontRef = useRef<HTMLTextAreaElement>(null);

  const errors = state.errors ?? {};
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const errorCount = Object.keys(errors).length;

  const monogram = previewName.trim().slice(0, 1).toUpperCase() || "?";
  const displayedPhotoUrl = objectUrl ?? (removePhoto ? null : initial.photoUrl);
  const effectivePhotoError = photoError ?? errors.photo;

  useEffect(() => {
    if (!birthDateRef.current) return;
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    birthDateRef.current.max = `${y}-${m}-${d}`;
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const syncGuidanceHeights = useCallback(() => {
    const doEl = doRef.current;
    const dontEl = dontRef.current;
    if (!doEl || !dontEl) return;

    doEl.style.height = "auto";
    dontEl.style.height = "auto";

    const doHeight = Math.max(GUIDANCE_MIN_HEIGHT, doEl.scrollHeight);
    const dontHeight = Math.max(GUIDANCE_MIN_HEIGHT, dontEl.scrollHeight);
    const sideBySide = typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches;

    if (sideBySide) {
      const target = `${Math.max(doHeight, dontHeight)}px`;
      doEl.style.height = target;
      dontEl.style.height = target;
    } else {
      doEl.style.height = `${doHeight}px`;
      dontEl.style.height = `${dontHeight}px`;
    }
  }, []);

  useLayoutEffect(() => {
    autoGrowElement(summaryRef.current, 92);
    syncGuidanceHeights();
  }, [syncGuidanceHeights]);

  useEffect(() => {
    const handleResize = () => {
      autoGrowElement(summaryRef.current, 92);
      syncGuidanceHeights();
    };
    window.addEventListener("resize", handleResize);

    const observer =
      typeof ResizeObserver !== "undefined" && guidanceSectionRef.current
        ? new ResizeObserver(() => syncGuidanceHeights())
        : null;
    if (observer && guidanceSectionRef.current) {
      observer.observe(guidanceSectionRef.current);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [syncGuidanceHeights]);

  function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      e.target.value = "";
      setPhotoError("Поддерживаются только изображения JPG, PNG и WebP.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      e.target.value = "";
      setPhotoError("Фото больше 5 МБ. Выберите файл поменьше.");
      return;
    }

    setPhotoError(null);
    setRemovePhoto(false);
    setObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  function handleRemovePhoto() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    setPhotoError(null);
    setObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRemovePhoto(true);
  }

  function applyTemplate(tpl: CardTemplate) {
    const hasDraft = Boolean(summary.trim() || doList.trim() || dontList.trim());
    if (hasDraft && !window.confirm(`Заменить тексты карточки шаблоном «${tpl.label}»? Контакты и имя сохранятся.`)) {
      return;
    }
    setSummary(tpl.summary);
    setDoList(tpl.doList);
    setDontList(tpl.dontList);
    setFlags(tpl.flags);
    setSeizureTimer(tpl.seizureTimer === null ? "" : String(tpl.seizureTimer));
    setCommunicator(tpl.communicator);
    if (!medications.trim()) setMedications(tpl.medications);
    if (!rescueMeds.trim()) setRescueMeds(tpl.rescueMeds);
    setAppliedTemplate(tpl.label);
    requestAnimationFrame(() => {
      autoGrowElement(summaryRef.current, 92);
      syncGuidanceHeights();
    });
  }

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
      <input type="hidden" name="removePhoto" value={removePhoto ? "1" : "0"} />

      {errorCount > 0 ? <Alert>{errors.form ?? "Проверьте поля, отмеченные ниже."}</Alert> : null}

      {/* Быстрый старт по готовому шаблону */}
      <section aria-labelledby={id("templates")} className="sticker-card space-y-3 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={id("templates")} className="font-display text-base text-ink sm:text-lg">
            Быстрый старт по шаблону
          </h2>
          <span className="text-xs font-medium text-muted">Необязательно — можно заполнить вручную</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {CARD_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="flex min-h-14 cursor-pointer flex-col items-start justify-between rounded-xl border-[1.5px] border-rule bg-paper px-3.5 py-2.5 text-left transition-colors hover:border-accent hover:bg-brand-soft"
            >
              <span className="text-sm font-bold text-ink">{tpl.label}</span>
              <span className="mt-1 text-xs font-medium leading-snug text-muted">{tpl.description}</span>
            </button>
          ))}
        </div>
        {appliedTemplate ? (
          <p role="status" className="text-sm font-semibold text-accent-deep">
            Применён шаблон «{appliedTemplate}» — отредактируйте формулировки под вашего ребёнка.
          </p>
        ) : null}
      </section>

      {/* 1. Основное */}
      <section aria-labelledby={id("main")} className="sticker-card space-y-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
          <h2 id={id("main")} className="font-display text-lg text-ink sm:text-xl">
            Основное — видят все
          </h2>
          <span className="sticker-badge border-rule bg-paper text-xs text-muted">Публичная карточка</span>
        </div>

        {/* Фотография */}
        <div className="rounded-2xl border border-rule bg-paper p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <label
              htmlFor={id("photo")}
              className="group relative flex size-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-[1.5px] border-line bg-surface transition-colors hover:border-accent"
              aria-label={displayedPhotoUrl ? "Заменить фото" : "Загрузить фото"}
            >
              {displayedPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- локальный object URL или подписанный URL
                <img src={displayedPhotoUrl} alt="Фото карточки" className="size-full object-cover" />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1 text-muted transition-colors group-hover:text-accent">
                  <span className="font-display text-2xl font-bold text-ink">{monogram}</span>
                  <span className="text-[11px] font-bold uppercase tracking-wide">Фото</span>
                </div>
              )}
            </label>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">Фотография</p>
              <p className="mt-0.5 text-sm text-muted">Необязательно. JPG, PNG или WebP, до 5 МБ.</p>

              <input
                ref={fileInputRef}
                id={id("photo")}
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="sr-only"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <label
                  htmlFor={id("photo")}
                  className="sticker-btn sticker-btn-secondary min-h-10 cursor-pointer px-4 py-2 text-sm"
                >
                  {displayedPhotoUrl ? "Заменить фото" : "Загрузить фото"}
                </label>
                {displayedPhotoUrl ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 px-3.5 py-2 text-sm"
                    onClick={handleRemovePhoto}
                  >
                    Удалить
                  </Button>
                ) : null}
              </div>

              {effectivePhotoError ? (
                <p role="alert" className="mt-2 text-sm font-bold text-danger-strong">
                  {effectivePhotoError}
                </p>
              ) : null}

              <label
                htmlFor={id("showPhoto")}
                className="mt-3.5 inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink"
              >
                <input
                  id={id("showPhoto")}
                  type="checkbox"
                  name="showPhoto"
                  defaultChecked={initial.showPhoto}
                  className="size-4.5 shrink-0 accent-accent"
                />
                <span>Показывать фото всем по QR (иначе — только медику)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Имя */}
        <Field id={id("personName")} label="Имя человека" error={errors.personName}>
          <input
            id={id("personName")}
            name="personName"
            required
            maxLength={LIMITS.personName}
            defaultValue={initial.personName}
            onChange={(e) => setPreviewName(e.target.value)}
            placeholder="Например: Арман"
            className={`${inputStyles} text-base font-bold sm:text-lg`}
            {...invalid("personName")}
          />
        </Field>

        {/* Главное */}
        <Field
          id={id("summary")}
          label="Главное в 1–2 фразах"
          hint="Это первое, что прочитает человек рядом. Например: «У меня аутизм, я почти не говорю. Если я один — я потерялся»."
          error={errors.summary}
        >
          <textarea
            ref={summaryRef}
            id={id("summary")}
            name="summary"
            rows={3}
            maxLength={LIMITS.summary}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            onInput={(e) => autoGrowElement(e.currentTarget, 92)}
            className={`${inputStyles} min-h-[5.75rem] resize-none overflow-hidden leading-relaxed`}
            {...invalid("summary")}
          />
        </Field>

        {/* Дата рождения + Кто видит */}
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
          <div>
            <Field
              id={id("birthDate")}
              label="Дата рождения"
              hint="Необязательно. День, месяц и год."
              error={errors.birthDate ?? errors.birthYear}
            >
              <input
                ref={birthDateRef}
                id={id("birthDate")}
                name="birthDate"
                type="date"
                min="1900-01-01"
                defaultValue={initial.birthDate}
                onChange={(e) => setBirthDateValue(e.target.value)}
                className={`${inputStyles} font-semibold`}
                {...invalid(errors.birthDate ? "birthDate" : "birthYear")}
              />
            </Field>
            {!birthDateValue && initial.birthYear ? (
              <>
                <input type="hidden" name="birthYear" value={initial.birthYear} />
                <p className="mt-1.5 text-xs font-medium text-muted">
                  Сейчас сохранён только год: {initial.birthYear}
                </p>
              </>
            ) : null}
          </div>

          <Field id={id("showBirthYear")} label="Кто видит дату" hint="Иначе её видит только медик.">
            <label
              htmlFor={id("showBirthYear")}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-line bg-paper px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:border-muted"
            >
              <input
                id={id("showBirthYear")}
                type="checkbox"
                name="showBirthYear"
                defaultChecked={initial.showBirthYear}
                className="size-5 shrink-0 accent-accent"
              />
              <span>Показывать всем по QR</span>
            </label>
          </Field>
        </div>
      </section>

      {/* 2. Рекомендовано / Запрещено (синхронный auto-grow) */}
      <section ref={guidanceSectionRef} aria-label="Инструкции поведения" className="grid items-stretch gap-5 sm:grid-cols-2">
        <div className="sticker-card flex flex-col p-5">
          <div className="mb-3 flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex size-6 items-center justify-center rounded-full bg-success text-xs font-bold text-white"
            >
              ✓
            </span>
            <span className="text-xs font-bold uppercase tracking-wide text-muted">Рекомендовано</span>
          </div>
          <Field id={id("doList")} label="Что делать" hint="Каждый пункт с новой строки, до 10." error={errors.doList}>
            <textarea
              ref={doRef}
              id={id("doList")}
              name="doList"
              rows={4}
              value={doList}
              onChange={(e) => setDoList(e.target.value)}
              onInput={syncGuidanceHeights}
              placeholder={"Говорите спокойно\nПомогите отойти от шума"}
              className={`${inputStyles} resize-none overflow-hidden leading-relaxed`}
              {...invalid("doList")}
            />
          </Field>
        </div>

        <div className="flex flex-col rounded-2xl border-[1.5px] border-danger/30 bg-danger-soft/50 p-5">
          <div className="mb-3 flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex size-6 items-center justify-center rounded-full bg-danger text-xs font-bold text-white"
            >
              ✕
            </span>
            <span className="text-xs font-bold uppercase tracking-wide text-danger-strong">Запрещено</span>
          </div>
          <Field
            id={id("dontList")}
            label="Чего не делать"
            hint="Каждый пункт с новой строки, до 10."
            error={errors.dontList}
          >
            <textarea
              ref={dontRef}
              id={id("dontList")}
              name="dontList"
              rows={4}
              value={dontList}
              onChange={(e) => setDontList(e.target.value)}
              onInput={syncGuidanceHeights}
              placeholder={"Не удерживайте за руки\nНе светите в глаза"}
              className={`${inputStyles} resize-none overflow-hidden leading-relaxed`}
              {...invalid("dontList")}
            />
          </Field>
        </div>
      </section>

      {/* 3. Контакты */}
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
            onClick={() => setContacts([...contacts, { name: "", relation: "", phone: "" }])}
          >
            + Добавить контакт
          </Button>
        ) : null}
      </section>

      {/* 4. Медицинские метки */}
      <section aria-labelledby={id("flags")} className="sticker-card space-y-4 p-5 sm:p-7">
        <div className="border-b border-rule pb-4">
          <h2 id={id("flags")} className="font-display text-lg text-ink sm:text-xl">
            Медицинские метки
          </h2>
          <p className="mt-1 text-sm font-medium text-muted">
            Пишите только то, что поможет в экстренной ситуации. По умолчанию метку видит только медик. Жизненно важное — аллергию на лекарства, кардиостимулятор, инсулин — лучше показать всем сразу.
          </p>
        </div>

        {errors.flags ? <p className="font-bold text-danger-strong">{errors.flags}</p> : null}

        <ol className="space-y-4">
          {flags.map((flag, i) => (
            <li key={i} className="rounded-2xl border border-rule bg-paper p-4 sm:p-5">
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
                    <option value="medic">Только медик</option>
                    <option value="public">Все сразу (жизненно важное)</option>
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
                    onInput={(e) => autoGrowElement(e.currentTarget, 76)}
                    onChange={(e) => setFlags(flags.map((f, j) => (j === i ? { ...f, note: e.target.value } : f)))}
                    className={`${inputStyles} min-h-[4.75rem] resize-none overflow-hidden leading-relaxed`}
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

        {/* Клинические детали для врача скорой (всегда скрыты от случайного взгляда) */}
        <div className="space-y-4 border-t border-rule pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base text-ink sm:text-lg">
              Данные для врача скорой
            </h3>
            <span className="sticker-badge border-accent/30 bg-brand-soft text-xs text-accent-deep">
              Видит только медик
            </span>
          </div>
          <p className="text-sm font-medium text-muted">
            Необязательно, но помогает бригаде рассчитать дозировку и быстро найти экстренный препарат.
          </p>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              id={id("weightKg")}
              label="Вес (кг)"
              hint="Для расчёта дозировок. Например: 28."
              error={errors.weightKg}
            >
              <input
                id={id("weightKg")}
                name="weightKg"
                type="text"
                inputMode="decimal"
                placeholder="28"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className={inputStyles}
                {...invalid("weightKg")}
              />
            </Field>

            <div className="sm:col-span-2">
              <Field
                id={id("rescueMeds")}
                label="Экстренный препарат с собой и где лежит"
                hint="Например: «В переднем кармане рюкзака — Буколам 5 мг» или «ЭпиПен 0.15 мг»."
                error={errors.rescueMeds}
              >
                <input
                  id={id("rescueMeds")}
                  name="rescueMeds"
                  type="text"
                  maxLength={LIMITS.rescueMeds}
                  value={rescueMeds}
                  onChange={(e) => setRescueMeds(e.target.value)}
                  className={inputStyles}
                  {...invalid("rescueMeds")}
                />
              </Field>
            </div>
          </div>

          <Field
            id={id("medications")}
            label="Постоянные лекарства и дозировки"
            hint="Что человек принимает каждый день, чтобы врач учёл совместимость."
            error={errors.medications}
          >
            <textarea
              id={id("medications")}
              name="medications"
              rows={2}
              maxLength={LIMITS.medications}
              value={medications}
              onChange={(e) => setMedications(e.target.value)}
              placeholder="Например: Леветирацетам 250 мг 2 раза в день"
              className={`${inputStyles} min-h-[4.75rem] leading-relaxed`}
              {...invalid("medications")}
            />
          </Field>
        </div>
      </section>

      {/* 5. Доступ медика и согласие */}
      <section aria-labelledby={id("medic")} className="sticker-card space-y-6 p-5 sm:p-7">
        <div className="space-y-4">
          <div className="border-b border-rule pb-4">
            <h2 id={id("medic")} className="font-display text-lg text-ink sm:text-xl">
              Как медик откроет скрытые данные
            </h2>
            <p className="mt-1 text-sm font-medium text-muted">
              Скрытые метки, все контакты, дата рождения и фото (если оно не открыто всем).
            </p>
          </div>

          <fieldset className="space-y-3">
            <legend className="sr-only">Режим доступа медика</legend>
            {MEDIC_ACCESS_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border-[1.5px] p-4 ${
                  medicAccess === option.value ? "border-ink bg-paper" : "border-rule bg-surface"
                }`}
              >
                <input
                  type="radio"
                  name="medicAccess"
                  value={option.value}
                  checked={medicAccess === option.value}
                  onChange={() => setMedicAccess(option.value)}
                  className="mt-1 size-5 shrink-0 accent-accent"
                />
                <span>
                  <span className="block font-bold text-ink">{option.title}</span>
                  <span className="mt-0.5 block text-sm font-medium text-ink-2">{option.text}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {errors.medicAccess ? <p className="font-bold text-danger-strong">{errors.medicAccess}</p> : null}

          {medicAccess === "pin" ? (
            <div className="space-y-4 rounded-2xl border border-rule bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-muted">
                  4–8 цифр. Сообщите его врачу заранее. Не пишите ПИН на браслете: его прочитает любой. Мы храним
                  только зашифрованный хэш — восстановить ПИН нельзя, только задать новый.
                </p>
                <span
                  className={`sticker-badge text-xs ${
                    initial.hasPin ? "border-success/35 bg-success-soft text-ink" : "border-rule bg-paper text-muted"
                  }`}
                >
                  {initial.hasPin ? "ПИН задан" : "ПИН не задан"}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
                <Field
                  id={id("pinInput")}
                  label={initial.hasPin ? "Новый ПИН" : "ПИН"}
                  hint={initial.hasPin ? "Оставьте пустым, чтобы не менять." : "4–8 цифр."}
                  error={errors.pin}
                >
                  <input
                    id={id("pinInput")}
                    name="pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    maxLength={8}
                    className={`${inputStyles} font-bold tracking-[0.25em]`}
                    {...invalid("pin")}
                  />
                </Field>
                {initial.hasPin ? (
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-line bg-paper px-3.5 py-2 text-sm font-semibold text-ink">
                    <input type="checkbox" name="removePin" className="size-5 shrink-0 accent-accent" />
                    <span>Убрать ПИН</span>
                  </label>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-3 border-t border-rule pt-5">
          <Field
            id={id("seizureTimer")}
            label="Таймер приступа на карточке"
            hint={
              <>
                Кнопка «Начался приступ»: человек рядом засекает время, видит короткие правила, а после порога —
                кнопку вызова 103. Вам приходят срочные уведомления о начале, превышении порога и конце приступа.{" "}
                <strong className="text-ink">Кнопку видит любой, кто отсканирует QR</strong> — по ней можно понять, что
                у человека бывают приступы. Обычно скорую вызывают, если приступ длится дольше{" "}
                {DEFAULT_SEIZURE_MINUTES} минут; уточните порог у своего врача.
              </>
            }
            error={errors.seizureTimer}
          >
            <select
              id={id("seizureTimer")}
              name="seizureTimer"
              value={seizureTimer}
              onChange={(e) => setSeizureTimer(e.target.value)}
              className={inputStyles}
              {...invalid("seizureTimer")}
            >
              <option value="">Не показывать</option>
              {SEIZURE_MINUTES_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  Показывать, вызывать 103 после {m} мин{m === DEFAULT_SEIZURE_MINUTES ? " (обычно)" : ""}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <fieldset className="space-y-3 border-t border-rule pt-5">
          <legend className="text-sm font-bold text-ink">Картинки для общения</legend>
          <p className="text-sm text-muted">
            Если человек почти не говорит: на карточке появится кнопка с крупными картинками, которые он может показать
            пальцем. Подписи — на языке того, кто сканирует. Отметьте нужные; ничего не отмечено — кнопки не будет.
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {COMMUNICATOR_ITEMS.map((item) => (
              <label
                key={item}
                className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] border-line bg-paper px-3 py-2 text-sm font-semibold text-ink has-[:checked]:border-ink has-[:checked]:bg-surface"
              >
                <input
                  type="checkbox"
                  name="communicator"
                  value={item}
                  checked={communicator.includes(item)}
                  onChange={(e) =>
                    setCommunicator((prev) =>
                      e.target.checked ? [...prev, item] : prev.filter((x) => x !== item),
                    )
                  }
                  className="size-5 shrink-0 accent-accent"
                />
                <CommunicatorIcon item={item} className="size-6 shrink-0" />
                <span className="min-w-0">{ru.communicator.items[item]}</span>
              </label>
            ))}
          </div>
          {errors.communicator ? <p className="font-bold text-danger-strong">{errors.communicator}</p> : null}
        </fieldset>

        <div className="rounded-2xl border border-rule bg-paper p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="consent"
              className="mt-1 size-5 shrink-0 accent-accent"
              {...invalid("consent")}
            />
            <span className="text-sm font-semibold text-ink sm:text-base">
              Я — сам этот человек, его родитель или законный представитель. Я согласен(на), что эти данные хранятся в
              Meder и показываются по QR-коду так, как указано выше. Подробнее — в{" "}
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
            <p id={`${id("consent")}-error`} className="mt-2 text-sm font-bold text-danger-strong">
              {errors.consent}
            </p>
          ) : null}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-4">
        <Button type="submit" disabled={pending} className="min-h-14 w-full px-8 text-lg sm:w-auto">
          {pending ? "Сохраняем…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
