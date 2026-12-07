"use client";

import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import type { MedicAccessMode, MedicalFlagType } from "@/lib/card-view";
import type { CardTemplate } from "@/lib/card-templates";
import type { CommunicatorItem } from "@/lib/communicator";
import { LIMITS } from "@/lib/validation/card";
import type { CardFormState } from "./actions";
import { ContactsSection, type ContactDraft } from "./form/contacts-section";
import { FlagsClinicalSection, type FlagDraft } from "./form/flags-clinical-section";
import { MedicOptionsSection } from "./form/medic-options-section";
import { PhotoField } from "./form/photo-field";
import { TemplatesPicker } from "./form/templates-picker";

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
  telegramLinked,
  medicAccessOverride,
}: {
  action: Action;
  initial: CardFormInitial;
  submitLabel: string;
  /** Подключено ли хоть одно уведомление в Telegram (для экстренного доступа). */
  telegramLinked: boolean;
  /** Режим медика вместо initial.medicAccess (новая карточка без Telegram — ПИН). */
  medicAccessOverride?: MedicAccessMode;
}) {
  const [state, formAction, pending] = useActionState<CardFormState, FormData>(action, {});
  const [flags, setFlags] = useState<FlagDraft[]>(initial.flags);
  const [contacts, setContacts] = useState<ContactDraft[]>(initial.contacts);
  const [previewName, setPreviewName] = useState(initial.personName);
  const [birthDateValue, setBirthDateValue] = useState(initial.birthDate);
  const [medicAccess, setMedicAccess] = useState<MedicAccessMode>(medicAccessOverride ?? initial.medicAccess);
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
  const [removePhoto, setRemovePhoto] = useState(false);
  const [appliedTemplate, setAppliedTemplate] = useState<string | null>(null);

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

  useEffect(() => {
    if (!birthDateRef.current) return;
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    birthDateRef.current.max = `${y}-${m}-${d}`;
  }, []);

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
    if (observer && guidanceSectionRef.current) observer.observe(guidanceSectionRef.current);

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [syncGuidanceHeights]);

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
    return errors[name] ? { "aria-invalid": true as const, "aria-describedby": `${id(name)}-error` } : {};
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

      <TemplatesPicker headingId={id("templates")} appliedTemplate={appliedTemplate} onApply={applyTemplate} />

      {/* 1. Основное */}
      <section aria-labelledby={id("main")} className="sticker-card space-y-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
          <h2 id={id("main")} className="font-display text-lg text-ink sm:text-xl">
            Основное — видят все
          </h2>
          <span className="sticker-badge border-rule bg-paper text-xs text-muted">Публичная карточка</span>
        </div>

        <PhotoField
          photoInputId={id("photo")}
          showPhotoId={id("showPhoto")}
          initialPhotoUrl={initial.photoUrl}
          defaultShowPhoto={initial.showPhoto}
          monogram={monogram}
          serverError={errors.photo}
          onRemoveChange={setRemovePhoto}
        />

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

        <Field
          id={id("summary")}
          label="Главное в 1–2 фразах"
          hint="Например: «У меня аутизм, я почти не говорю. Если я один — я потерялся»."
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

        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <div>
            <Field
              id={id("birthDate")}
              label="Дата рождения"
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
                <p className="mt-1.5 text-xs font-medium text-muted">Год: {initial.birthYear}</p>
              </>
            ) : null}
          </div>

          <Field id={id("showBirthYear")} label="Видимость даты">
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
      <section
        ref={guidanceSectionRef}
        aria-label="Инструкции поведения"
        className="grid items-stretch gap-5 sm:grid-cols-2"
      >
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
          <Field id={id("doList")} label="Что делать" hint="По пункту на строку." error={errors.doList}>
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
            hint="По пункту на строку."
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

      <ContactsSection id={id} contacts={contacts} errors={errors} onChange={setContacts} />

      <FlagsClinicalSection
        id={id}
        flags={flags}
        weightKg={weightKg}
        medications={medications}
        rescueMeds={rescueMeds}
        errors={errors}
        onFlagsChange={setFlags}
        onWeightChange={setWeightKg}
        onMedicationsChange={setMedications}
        onRescueMedsChange={setRescueMeds}
      />

      <MedicOptionsSection
        id={id}
        hasPin={initial.hasPin}
        telegramLinked={telegramLinked}
        medicAccess={medicAccess}
        seizureTimer={seizureTimer}
        communicator={communicator}
        errors={errors}
        onMedicAccessChange={setMedicAccess}
        onSeizureTimerChange={setSeizureTimer}
        onCommunicatorChange={setCommunicator}
      />

      <div className="flex flex-wrap items-center justify-end gap-4">
        <Button type="submit" disabled={pending} className="min-h-14 w-full px-8 text-lg sm:w-auto">
          {pending ? "Сохраняем…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
