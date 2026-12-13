import type { Locale } from "./index";

export const pageError: Record<Locale, { title: string; text: string; home: string; retry: string }> = {
  ru: {
    title: "Не удалось загрузить страницу",
    text: "Произошла временная ошибка. Попробуйте обновить экран. Если человеку рядом нужна срочная помощь, позвоните 103 или 112.",
    retry: "Попробовать снова",
    home: "На главную",
  },
  kk: {
    title: "Бет жүктелмеді",
    text: "Уақытша қате шықты. Бетті жаңартып көріңіз. Қасыңыздағы адамға шұғыл көмек қажет болса, 103 немесе 112 нөміріне қоңырау шалыңыз.",
    retry: "Қайталап көру",
    home: "Басты бетке",
  },
  en: {
    title: "Couldn’t load this page",
    text: "Please try refreshing the page. If someone nearby needs urgent help, call 103 or 112.",
    retry: "Try again",
    home: "Home",
  },
};
