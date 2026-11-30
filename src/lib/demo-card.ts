import type { CardView } from "./card-view";
import type { Locale } from "./i18n";

export const DEMO_MEDIC_PIN = "1234";

const DEMO_CONTENT: Record<Locale, { publicView: CardView; medicView: CardView }> = {
  ru: {
    publicView: {
      level: "public",
      personName: "Арман Сериков",
      birthYear: null,
      birthDate: null,
      photoUrl: null,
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
      summary:
        "У меня аутизм, я почти не говорю и могу растеряться в шумном месте. Если я один — я потерялся.",
      doList: [],
      dontList: [],
      flags: [
        { type: "autism", note: "РАС; невербальный, понимает простые фразы на русском и казахском." },
        { type: "epilepsy", note: "Принимает леветирацетам 250 мг 2 раза в день. Последний приступ 8 месяцев назад." },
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
      summary:
        "Менде аутизм бар, сөйлей алмаймын және шулы жерде абдырап қалуым мүмкін. Жалғыз болсам — адасып кеттім.",
      doList: [],
      dontList: [],
      flags: [
        { type: "autism", note: "Аутизм (РАС); сөйлемейді, қазақ және орыс тіліндегі қарапайым сөздерді түсінеді." },
        { type: "epilepsy", note: "Леветирацетам 250 мг күніне 2 рет қабылдайды. Соңғы ұстама 8 ай бұрын." },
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
      summary:
        "I have autism, I am mostly non-verbal and can get overwhelmed in noisy places. If I am alone, I am lost.",
      doList: [],
      dontList: [],
      flags: [
        { type: "autism", note: "ASD; non-verbal, understands simple phrases in Kazakh and Russian." },
        { type: "epilepsy", note: "Takes levetiracetam 250 mg twice daily. Last seizure 8 months ago." },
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
