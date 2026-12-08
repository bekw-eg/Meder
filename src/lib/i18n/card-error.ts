import type { Locale } from "./index";

/**
 * Тексты страницы ошибки карточки (src/app/c/[code]/error.tsx). Граница ошибок
 * — клиентский компонент, серверный getDict() там недоступен, а словари целиком
 * тянуть в браузер ради одного экрана незачем. Поэтому — маленький отдельный набор.
 *
 * Экран видит человек рядом, когда база недоступна: данных карточки нет,
 * поэтому главное — сразу дать позвонить в 103/112 и объяснить, что делать.
 */
export interface CardErrorTexts {
  title: string;
  text: string;
  stay: string;
  retry: string;
  ambulance: string;
  unified: string;
}

export const CARD_ERROR_TEXTS: Record<Locale, CardErrorTexts> = {
  ru: {
    title: "Карточка временно не загрузилась",
    text: "Сервер Meder сейчас не отвечает. Если человеку нужна помощь — звоните в скорую 103 или в единую службу 112.",
    stay: "Пожалуйста, оставайтесь рядом с человеком. Если на наклейке напечатан номер близких — позвоните по нему.",
    retry: "Попробовать снова",
    ambulance: "Скорая помощь",
    unified: "Единая служба",
  },
  kk: {
    title: "Карточка уақытша жүктелмеді",
    text: "Meder сервері қазір жауап бермей тұр. Адамға көмек керек болса — 103 жедел жәрдемге немесе 112 бірыңғай қызметке қоңырау шалыңыз.",
    stay: "Адамның қасында болыңыз. Жапсырмада жақындарының нөмірі басылған болса — соған қоңырау шалыңыз.",
    retry: "Қайталап көру",
    ambulance: "Жедел жәрдем",
    unified: "Бірыңғай қызмет",
  },
  en: {
    title: "The card could not load",
    text: "The Meder server is not responding right now. If the person needs help, call the ambulance on 103 or emergency services on 112.",
    stay: "Please stay with the person. If a family phone number is printed on the sticker, call it.",
    retry: "Try again",
    ambulance: "Ambulance",
    unified: "Emergency services",
  },
};

/** Язык из атрибута lang корневого макета; неизвестный — русский. */
export function cardErrorTexts(lang: string | null | undefined): CardErrorTexts {
  const key = (lang ?? "").slice(0, 2).toLowerCase();
  return key === "kk" || key === "en" ? CARD_ERROR_TEXTS[key] : CARD_ERROR_TEXTS.ru;
}
