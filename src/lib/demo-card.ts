import type { CardView } from "./card-view";
import type { Locale } from "./i18n";

const DEMO_CONTENT: Record<Locale, { publicView: CardView; medicView: CardView }> = {
  ru: {
    publicView: {
      level: "public",
      personName: "Арман Сериков",
      birthYear: null,
      birthDate: null,
      photoUrl: null,
      weightKg: null,
      medications: "",
      rescueMeds: "",
      updatedAt: null,
      summary:
        "У меня аутизм, я почти не говорю и могу растеряться в шумном месте. Если я один — я потерялся.",
      doList: [
        "Говорите спокойным, негромким голосом и покажите этот экран.",
        "Помогите отойти в тихое место вдали от дороги и толпы.",
        "Позвоните маме по красной кнопке выше или оставайтесь рядом до её приезда.",
      ],
      dontList: [
        "Не хватайте резко за руки и не пытайтесь обнять без предупреждения.",
        "Не кричите, не светите фонариком в глаза и не собирайте вокруг толпу.",
        "Не давайте еду или лекарства без звонка родителю.",
      ],
      flags: [{ type: "autism", note: "Чувствителен к громкому шуму и яркому свету." }],
      contacts: [{ name: "Айгерим", relation: "мама", phone: "+7 700 000 00 00" }],
    },
    medicView: {
      level: "medic",
      personName: "Арман Сериков",
      birthYear: 2017,
      birthDate: "2017-05-14",
      photoUrl: null,
      weightKg: 28,
      medications: "Леветирацетам 250 мг 2 раза в день (утром и вечером).",
      rescueMeds: "В переднем кармане рюкзака — Буколам (мидазолам) 5 мг (шприц) и наушники с шумоподавлением.",
      updatedAt: "2026-11-20T10:00:00Z",
      summary:
        "У меня аутизм, я почти не говорю и могу растеряться в шумном месте. Если я один — я потерялся.",
      doList: [],
      dontList: [],
      flags: [
        { type: "autism", note: "РАС; невербальный, понимает простые фразы на русском и казахском." },
        { type: "epilepsy", note: "Последний приступ 8 месяцев назад. Порог вызова скорой — 5 минут." },
        { type: "allergy", note: "Аллергия на пенициллин и лидокаин (крапивница, отёк)." },
      ],
      contacts: [
        { name: "Айгерим", relation: "мама", phone: "+7 700 000 00 00" },
        { name: "Ерлан", relation: "папа", phone: "+7 700 000 00 01" },
      ],
    },
  },
  kk: {
    publicView: {
      level: "public",
      personName: "Арман Серіков",
      birthYear: null,
      birthDate: null,
      photoUrl: null,
      weightKg: null,
      medications: "",
      rescueMeds: "",
      updatedAt: null,
      summary:
        "Менде аутизм бар, сөйлей алмаймын және шулы жерде абдырап қалуым мүмкін. Жалғыз болсам — адасып кеттім.",
      doList: [
        "Сабырлы, бәсең дауыспен сөйлеп, осы экранды көрсетіңіз.",
        "Жол мен көп адамнан алысырақ тыныш жерге өтуге көмектесіңіз.",
        "Жоғарыдағы қызыл түймемен анасына қоңырау шалыңыз немесе келгенше жанында болыңыз.",
      ],
      dontList: [
        "Ескертусіз қолынан кенет ұстамаңыз және құшақтауға тырыспаңыз.",
        "Айқайламаңыз, көзіне шам жақпаңыз, жанына көп адам жинамаңыз.",
        "Ата-анасына хабарласпай тұрып тамақ немесе дәрі бермеңіз.",
      ],
      flags: [{ type: "autism", note: "Қатты дыбыс пен жарқын жарыққа сезімтал." }],
      contacts: [{ name: "Айгерім", relation: "анасы", phone: "+7 700 000 00 00" }],
    },
    medicView: {
      level: "medic",
      personName: "Арман Серіков",
      birthYear: 2017,
      birthDate: "2017-05-14",
      photoUrl: null,
      weightKg: 28,
      medications: "Леветирацетам 250 мг күніне 2 рет (таңертең және кешке).",
      rescueMeds: "Рюкзактың алдыңғы қалтасында — Буколам (мидазолам) 5 мг және шуды басатын құлаққап.",
      updatedAt: "2026-11-20T10:00:00Z",
      summary:
        "Менде аутизм бар, сөйлей алмаймын және шулы жерде абдырап қалуым мүмкін. Жалғыз болсам — адасып кеттім.",
      doList: [],
      dontList: [],
      flags: [
        { type: "autism", note: "Аутизм (РАС); сөйлемейді, қазақ және орыс тіліндегі қарапайым сөздерді түсінеді." },
        { type: "epilepsy", note: "Соңғы ұстама 8 ай бұрын. Жедел жәрдем шақыру шегі — 5 минут." },
        { type: "allergy", note: "Пенициллин мен лидокаинге аллергия (бөртпе, ісіну)." },
      ],
      contacts: [
        { name: "Айгерім", relation: "анасы", phone: "+7 700 000 00 00" },
        { name: "Ерлан", relation: "әкесі", phone: "+7 700 000 00 01" },
      ],
    },
  },
  en: {
    publicView: {
      level: "public",
      personName: "Arman Serikov",
      birthYear: null,
      birthDate: null,
      photoUrl: null,
      weightKg: null,
      medications: "",
      rescueMeds: "",
      updatedAt: null,
      summary:
        "I have autism, I am mostly non-verbal and can get overwhelmed in noisy places. If I am alone, I am lost.",
      doList: [
        "Speak in a calm, quiet voice and show me this screen.",
        "Help guide me to a quiet spot away from traffic and crowds.",
        "Call my mom using the red button above or stay nearby until she arrives.",
      ],
      dontList: [
        "Do not grab my arms suddenly or try to hug me without warning.",
        "Do not shout, shine a flashlight in my eyes, or gather a crowd.",
        "Do not give food or medication before speaking to a parent.",
      ],
      flags: [{ type: "autism", note: "Sensitive to loud noises and bright lights." }],
      contacts: [{ name: "Aigerim", relation: "mom", phone: "+7 700 000 00 00" }],
    },
    medicView: {
      level: "medic",
      personName: "Arman Serikov",
      birthYear: 2017,
      birthDate: "2017-05-14",
      photoUrl: null,
      weightKg: 28,
      medications: "Levetiracetam 250 mg twice daily (morning and evening).",
      rescueMeds: "Front pocket of backpack — Buccolam (midazolam) 5 mg oral syringe and noise-cancelling headphones.",
      updatedAt: "2026-11-20T10:00:00Z",
      summary:
        "I have autism, I am mostly non-verbal and can get overwhelmed in noisy places. If I am alone, I am lost.",
      doList: [],
      dontList: [],
      flags: [
        { type: "autism", note: "ASD; non-verbal, understands simple phrases in Kazakh and Russian." },
        { type: "epilepsy", note: "Last seizure 8 months ago. Ambulance threshold is 5 minutes." },
        { type: "allergy", note: "Allergic to penicillin and lidocaine (hives, swelling)." },
      ],
      contacts: [
        { name: "Aigerim", relation: "mom", phone: "+7 700 000 00 00" },
        { name: "Yerlan", relation: "dad", phone: "+7 700 000 00 01" },
      ],
    },
  },
};

export function getDemoCard(locale: Locale): { publicView: CardView; medicView: CardView } {
  return DEMO_CONTENT[locale];
}
