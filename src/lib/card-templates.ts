import type { MedicalFlagType } from "@/lib/card-view";
import type { CommunicatorItem } from "@/lib/communicator";
import type { Locale } from "@/lib/i18n";
import { CARD_TEMPLATE_TEXT } from "./card-template-text";

export type CardTemplateId = "autism" | "epilepsy" | "diabetes" | "allergy";

export interface CardTemplate {
  id: CardTemplateId;
  label: string;
  description: string;
  summary: string;
  doList: string;
  dontList: string;
  flags: { type: MedicalFlagType; note: string; visible_level: "public" | "medic" }[];
  seizureTimer: number | null;
  communicator: CommunicatorItem[];
  medications: string;
  rescueMeds: string;
}

/**
 * Готовые стартовые шаблоны для родителей: помогают не начинать с чистого листа.
 * После выбора родитель редактирует любой текст под своего ребёнка.
 *
 * Тексты — общие правила первой помощи, врачом ещё не проверены (см. README).
 * Главное правило для шаблонов: ничего, что задерживает вызов 103 или
 * экстренный препарат человека.
 */
export const CARD_TEMPLATES: readonly CardTemplate[] = [
  {
    id: "autism",
    label: "Аутизм (РАС)",
    description: "Мало говорит, чувствителен к шуму + карточки общения",
    summary: "У меня аутизм, я почти не говорю и могу растеряться в шумном месте. Если я один — я потерялся.",
    doList: [
      "Говорите спокойным, тихим голосом и покажите этот экран.",
      "Помогите отойти в тихое место вдали от дороги и толпы.",
      "Позвоните близкому по красной кнопке и оставайтесь рядом до его приезда.",
    ].join("\n"),
    dontList: [
      "Не хватайте резко за руки и не пытайтесь обнять без предупреждения.",
      "Не кричите, не светите в глаза и не собирайте вокруг толпу.",
      "Не давайте еду или лекарства без звонка родителю.",
    ].join("\n"),
    flags: [{ type: "autism", note: "Чувствителен к громким звукам и яркому свету.", visible_level: "public" }],
    seizureTimer: null,
    communicator: ["pain", "drink", "toilet", "home", "parent", "loud", "scared", "yes", "no", "help"],
    medications: "",
    rescueMeds: "",
  },
  {
    id: "epilepsy",
    label: "Эпилепсия",
    description: "Инструкция при приступе + таймер на 5 минут",
    summary: "У меня эпилепсия. Если начался приступ — засеките время по кнопке ниже и позвоните близкому.",
    doList: [
      "Нажмите кнопку «Начался приступ», чтобы засечь время.",
      "Уберите твёрдые предметы и подложите что-то мягкое под голову.",
      "Когда судороги закончатся — аккуратно поверните на бок и оставайтесь рядом.",
    ].join("\n"),
    dontList: [
      "Ничего не кладите в рот и не пытайтесь разжать зубы.",
      "Не удерживайте руки и ноги во время судорог.",
      "Не давайте воду или таблетки, пока человек полностью не придёт в себя.",
    ].join("\n"),
    flags: [{ type: "epilepsy", note: "При приступе дольше 5 минут вызывайте скорую 103.", visible_level: "public" }],
    seizureTimer: 5,
    communicator: [],
    medications: "",
    rescueMeds: "",
  },
  {
    id: "diabetes",
    label: "Диабет 1 типа",
    description: "Помощь при падении сахара (гипогликемии)",
    summary: "У меня диабет 1 типа. Если я слабею, дрожу, путаюсь в словах или теряю сознание — срочно помогите.",
    doList: [
      "Если я в сознании и могу глотать — дайте сладкий сок, сахар или конфету (проверьте рюкзак).",
      "Позвоните близкому по красной кнопке выше.",
      "Если я без сознания — сразу звоните 103 и скажите про диабет 1 типа.",
    ].join("\n"),
    dontList: [
      "Не вводите инсулин самостоятельно без врача или родителя.",
      "Не давайте еду или жидкость, если человек без сознания.",
      "Не оставляйте одного, даже если стало лучше.",
    ].join("\n"),
    flags: [{ type: "diabetes", note: "Инсулинозависимый диабет 1 типа; риск гипогликемии.", visible_level: "public" }],
    seizureTimer: null,
    communicator: [],
    medications: "",
    rescueMeds: "",
  },
  {
    id: "allergy",
    label: "Тяжёлая аллергия",
    description: "Риск анафилаксии и экстренный препарат с собой",
    summary: "У меня тяжёлая аллергия (риск отёка и удушья). Если мне трудно дышать или появилась сыпь — срочно звоните 103.",
    doList: [
      "При затруднённом дыхании, отёке губ или языка, слабости сразу звоните 103.",
      "Есть с собой автоинъектор адреналина — помогите сделать укол по инструкции на шприце, не дожидаясь родителя.",
      "Если трудно дышать — помогите сесть; если слабость или головокружение — уложите и приподнимите ноги.",
      "Позвоните близкому и передайте медикам, на что аллергия.",
    ].join("\n"),
    dontList: [
      "Не давайте еду и напитки.",
      "Не заставляйте вставать или идти.",
      "Не оставляйте одного, даже если стало лучше.",
    ].join("\n"),
    flags: [{ type: "allergy", note: "Укажите здесь конкретные аллергены (орехи, лекарства, укусы).", visible_level: "public" }],
    seizureTimer: null,
    communicator: [],
    medications: "",
    rescueMeds: "Автоинъектор адреналина — укажите, где лежит (например, внешний карман рюкзака).",
  },
];

export function getCardTemplates(locale: Locale): readonly CardTemplate[] {
  if (locale === "ru") return CARD_TEMPLATES;

  return CARD_TEMPLATES.map((template) => {
    const { flagNote, ...text } = CARD_TEMPLATE_TEXT[locale][template.id];
    return {
      ...template,
      ...text,
      doList: text.doList.join("\n"),
      dontList: text.dontList.join("\n"),
      flags: template.flags.map((flag) => ({ ...flag, note: flagNote })),
    };
  });
}
