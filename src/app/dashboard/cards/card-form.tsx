"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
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
import { unstable_rethrow } from "next/navigation";
import { StickyActionBar } from "@/components/layout";
import { FormPart } from "./form/form-part";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import type { MedicAccessMode, MedicalFlagType } from "@/lib/card-view";
import type { CardTemplate } from "@/lib/card-templates";
import type { CommunicatorItem } from "@/lib/communicator";
import { LIMITS } from "@/lib/validation/card";
import type { CardFormState } from "./actions";
import { ContactsSection, phoneErrorText, type ContactDraft } from "./form/contacts-section";
import { FlagsClinicalSection, type FlagDraft } from "./form/flags-clinical-section";
import { MedicOptionsSection } from "./form/medic-options-section";
import { PhotoField } from "./form/photo-field";
import { TemplatesPicker } from "./form/templates-picker";
import { useUnsavedChanges } from "./use-unsaved-changes";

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
  flags: { id?: string; type: MedicalFlagType; note: string; visible_level: "public" | "medic" }[];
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
  medicAccess: "pin",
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

/** Обрыв связи не должен стирать форму: без этого вместо неё открывается экран ошибки. */
function keepDraft(action: Action): Action {
  return async (state, formData) => {
    try {
      return await action(state, formData);
    } catch (error) {
      unstable_rethrow(error);
      return { errors: { form: CONNECTION_LOST } };
    }
  };
}

const CONNECTION_LOST = "Не удалось связаться с сервером. Всё, что вы ввели, осталось в форме. Проверьте интернет и сохраните ещё раз.";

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
  family = false,
}: {
  action: Action;
  initial: CardFormInitial;
  submitLabel: string;
  /** Подключено ли хоть одно уведомление в Telegram (для экстренного доступа). */
  telegramLinked: boolean;
  family?: boolean;
}) {
  const t = useOwnerTranslator();
  const [state, formAction, pending] = useActionState<CardFormState, FormData>(keepDraft(action), {});
  const [currentPart, setCurrentPart] = useState(1);
  const formRef = useRef<HTMLFormElement>(null);
  const [flags, setFlags] = useState<FlagDraft[]>(initial.flags);
  const [contacts, setContacts] = useState<ContactDraft[]>(initial.contacts);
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
  const [removePhoto, setRemovePhoto] = useState(false);
  const [appliedTemplate, setAppliedTemplate] = useState<string | null>(null);

  const birthDateRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const guidanceSectionRef = useRef<HTMLElement>(null);
  const doRef = useRef<HTMLTextAreaElement>(null);
  const dontRef = useRef<HTMLTextAreaElement>(null);

  const errors = Object.fromEntries(Object.entries(state.errors ?? {}).map(([field, message]) => {
    const max = /^Не больше (\d+) (символов|контактов|меток)$/.exec(message);
    if (max) return [field, t(`Не больше {0} ${max[2]}`, max[1])];
    const list = /^(Что делать|Чего не делать): (пункт длиннее|не больше) (\d+) (символов|пунктов)$/.exec(message);
    if (list) {
      const key = list[2] === "пункт длиннее" ? "Пункт длиннее {0} символов" : "Не больше {0} пунктов";
      return [field, `${t(list[1])}: ${t(key, list[3])}`];
    }
    return [field, phoneErrorText(message, t)];
  }));
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const errorCount = Object.keys(errors).length;
  const monogram = previewName.trim().slice(0, 1).toUpperCase() || "?";
  useUnsavedChanges(formRef, t("Есть несохранённые изменения. Покинуть страницу и потерять их?"));

  useEffect(() => {
    function openPart() {
      const part = formRef.current?.querySelector<HTMLDetailsElement>(
        `details[id="${window.location.hash.slice(1).replace(/[^a-z0-9-]/gi, "")}"]`,
      );
      if (!part) return;
      part.open = true;
      part.querySelector("summary")?.focus();
    }
    openPart();
    window.addEventListener("hashchange", openPart);
    return () => window.removeEventListener("hashchange", openPart);
  }, []);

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
    if (hasDraft && !window.confirm(t("Заменить тексты карточки шаблоном «{0}»? Контакты и имя сохранятся.", t(tpl.label)))) {
      return;
    }
    setSummary(tpl.summary);
    setDoList(tpl.doList);
    setDontList(tpl.dontList);
    // Метки владельца остаются: «Второй родитель» не меняет, что видно всем.
    setFlags(family
      ? [...flags, ...tpl.flags.filter((f) => !flags.some(({ type }) => type === f.type))].slice(0, LIMITS.flags)
      : tpl.flags);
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

  useEffect(() => {
    const form = formRef.current;
    if (!(state.errors || state.signedOut) || !form) return;
    for (const part of form.querySelectorAll("details")) {
      if (part.querySelector("[aria-invalid=true], p.text-danger-strong, [role=alert]")) part.open = true;
    }
    const target = form.querySelector<HTMLElement>("[aria-invalid=true]") ?? form.querySelector<HTMLElement>("[role=alert]");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [state]);

  function invalid(name: string) {
    return errors[name] ? { "aria-invalid": true as const, "aria-describedby": `${id(name)}-error` } : {};
  }

  return (
    <form
      noValidate
      ref={formRef}
      className="card-editor"
      onFocusCapture={(event) => {
        const part = event.target.closest("details")?.dataset.part;
        if (part) setCurrentPart(Number(part));
      }}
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

      {state.signedOut ? (
        <Alert>
          {t("Сеанс закончился, но всё, что вы ввели, осталось в форме. Войдите в новой вкладке, вернитесь сюда и сохраните ещё раз.")}{" "}
          <a href="/login" target="_blank" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("Войти")}</a>
        </Alert>
      ) : null}
      {errorCount > 0 ? <Alert>{errors.form ?? t("Проверьте поля, отмеченные ниже.")}</Alert> : null}

      <TemplatesPicker headingId={id("templates")} appliedTemplate={appliedTemplate} onApply={applyTemplate} />

      <FormPart number={1} title={t("Основное — видят все")} note={t("Нужно заполнить")}>
        <section aria-labelledby={id("main")} className="space-y-5">
          <h2 id={id("main")} className="sr-only">{t("Основное — видят все")}</h2>

          <Field id={id("personName")} label={t("Имя человека")} error={errors.personName}>
            <input
              id={id("personName")}
              name="personName"
              required
              maxLength={LIMITS.personName}
              defaultValue={initial.personName}
              onChange={(e) => setPreviewName(e.target.value)}
              placeholder={t("Например: Арман")}
              className={`${inputStyles} text-base font-bold sm:text-lg`}
              {...invalid("personName")}
            />
          </Field>

          {!family && <PhotoField
            photoInputId={id("photo")}
            showPhotoId={id("showPhoto")}
            initialPhotoUrl={initial.photoUrl}
            defaultShowPhoto={initial.showPhoto}
            monogram={monogram}
            serverError={errors.photo}
            onRemoveChange={setRemovePhoto}
          />}

          <Field
            id={id("summary")}
            label={t("Главное в 1–2 фразах")}
            hint={t("Например: «У меня аутизм, я почти не говорю. Если я один — я потерялся».")}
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
                label={t("Дата рождения")}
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
                  <p className="mt-1.5 text-xs font-medium text-muted">{t("Год:") + " "}{initial.birthYear}</p>
                </>
              ) : null}
            </div>

            {!family && <Field id={id("showBirthYear")} label={t("Видимость даты")}>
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
                <span>{t("Показывать всем по QR")}</span>
              </label>
            </Field>}
          </div>
        </section>
      </FormPart>

      <FormPart number={2} title={t("Памятка")} note={t("По желанию")}>
        {/* 2. Рекомендовано / Запрещено (синхронный auto-grow) */}
        <section
          ref={guidanceSectionRef}
          aria-label={t("Инструкции поведения")}
          className="grid items-stretch gap-5 sm:grid-cols-2"
        >
          <div className="flex flex-col rounded-2xl bg-brand-soft p-4">
            <div className="mb-3 flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-flex size-6 items-center justify-center rounded-full bg-success text-xs font-bold text-white"
              >
                ✓
              </span>
              <span className="text-xs font-bold uppercase tracking-wide text-muted">{t("Рекомендовано")}</span>
            </div>
            <Field id={id("doList")} label={t("Что делать")} hint={t("По пункту на строку.")} error={errors.doList}>
              <textarea
                ref={doRef}
                id={id("doList")}
                name="doList"
                rows={4}
                value={doList}
                onChange={(e) => setDoList(e.target.value)}
                onInput={syncGuidanceHeights}
                placeholder={t("Говорите спокойно Помогите отойти от шума")}
                className={`${inputStyles} resize-none overflow-hidden leading-relaxed`}
                {...invalid("doList")}
              />
            </Field>
          </div>

          <div className="flex flex-col rounded-2xl bg-danger-soft p-4">
            <div className="mb-3 flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-flex size-6 items-center justify-center rounded-full bg-danger text-xs font-bold text-white"
              >
                ✕
              </span>
              <span className="text-xs font-bold uppercase tracking-wide text-danger-strong">{t("Запрещено")}</span>
            </div>
            <Field
              id={id("dontList")}
              label={t("Чего не делать")}
              hint={t("По пункту на строку.")}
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
                placeholder={t("Не удерживайте за руки Не светите в глаза")}
                className={`${inputStyles} resize-none overflow-hidden leading-relaxed`}
                {...invalid("dontList")}
              />
            </Field>
          </div>
        </section>
      </FormPart>

      <FormPart number={3} title={t("Кому звонить")} note={t("Нужно заполнить")}>
        <ContactsSection id={id} contacts={contacts} errors={errors} onChange={setContacts} />
      </FormPart>

      <FormPart number={4} title={t("Медицинские метки")} note={t("По желанию")}>
        <FlagsClinicalSection
          id={id}
          flags={flags}
          ownerFlags={family ? initial.flags : undefined}
          weightKg={weightKg}
          medications={medications}
          rescueMeds={rescueMeds}
          errors={errors}
          onFlagsChange={setFlags}
          onWeightChange={setWeightKg}
          onMedicationsChange={setMedications}
          onRescueMedsChange={setRescueMeds}
        />
      </FormPart>

      <FormPart number={5} title={t(family ? "Инструменты и согласие" : "Доступ медика и инструменты")}
        note={t(family || initial.hasPin ? "Нужно согласие" : "Нужны ПИН-код и согласие")}>
        <MedicOptionsSection
          family={family}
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
      </FormPart>

      <StickyActionBar className="editor-save">
        <div className="form-progress">
          <span>{t("Раздел {0} из {1}", currentPart, 5)}</span>
          <progress aria-label={t("Раздел {0} из {1}", currentPart, 5)} value={currentPart} max={5} />
        </div>
        <Button type="submit" disabled={pending} className="min-h-14 w-full px-8 text-lg sm:w-auto">
          {pending ? t("Сохраняем…") : submitLabel}
        </Button>
      </StickyActionBar>
    </form>
  );
}
