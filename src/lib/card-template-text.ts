import type { CardTemplate, CardTemplateId } from "./card-templates";

type TemplateText = Pick<CardTemplate, "label" | "description" | "summary" | "rescueMeds"> & {
  doList: string[];
  dontList: string[];
  flagNote: string;
};

export const CARD_TEMPLATE_TEXT: Record<"kk" | "en", Record<CardTemplateId, TemplateText>> = {
  en: {
    autism: {
      label: "Autism (ASD)",
      description: "Limited speech, sensitivity to noise, and communication pictures",
      summary: "I am autistic. I rarely speak and can become disoriented in noisy places. If I am alone, I am lost.",
      doList: [
        "Speak in a calm, quiet voice and show this screen.",
        "Help me move somewhere quiet, away from traffic and crowds.",
        "Use the red button to call my contact and stay with me until they arrive.",
      ],
      dontList: [
        "Do not grab my hands or try to hug me without warning.",
        "Do not shout, shine a light in my eyes, or let a crowd gather.",
        "Call my parent before giving me food or medication.",
      ],
      flagNote: "Sensitive to loud sounds and bright lights.",
      rescueMeds: "",
    },
    epilepsy: {
      label: "Epilepsy",
      description: "Seizure first aid and a five-minute timer",
      summary: "I have epilepsy. If I have a seizure, use the button below to time it and call my contact.",
      doList: [
        "Tap the seizure start button to start the timer.",
        "Move hard objects away and place something soft under my head.",
        "When the convulsions stop, gently turn me onto my side and stay with me.",
      ],
      dontList: [
        "Do not put anything in my mouth or try to open my jaw.",
        "Do not restrain my arms or legs during convulsions.",
        "Wait until I am fully alert before giving water or tablets.",
      ],
      flagNote: "Call 103 for an ambulance if the seizure lasts more than five minutes.",
      rescueMeds: "",
    },
    diabetes: {
      label: "Type 1 diabetes",
      description: "Help with low blood sugar (hypoglycaemia)",
      summary: "I have type 1 diabetes. Please help urgently if I become weak, shaky or confused, or lose consciousness.",
      doList: [
        "If I am conscious and can swallow, give me sweet juice, sugar or candy (check my backpack).",
        "Use the red button above to call my contact.",
        "If I am unconscious, call 103 immediately and say that I have type 1 diabetes.",
      ],
      dontList: [
        "Do not give insulin on your own without a doctor or parent.",
        "Do not give me food or drink if I am unconscious.",
        "Stay with me even if I seem to feel better.",
      ],
      flagNote: "Insulin-dependent type 1 diabetes, with a risk of low blood sugar.",
      rescueMeds: "",
    },
    allergy: {
      label: "Severe allergy",
      description: "Risk of anaphylaxis and emergency medication carried",
      summary: "I have a severe allergy and may develop swelling or difficulty breathing. If I struggle to breathe or develop a rash, call 103 urgently.",
      doList: [
        "Call 103 immediately if I struggle to breathe, my lips or tongue swell, or I become weak.",
        "Help me use my adrenaline auto-injector as directed on the device. Do not wait for my parent.",
        "If I struggle to breathe, help me sit up slowly. If I feel weak or dizzy, lay me down and raise my legs.",
        "Call my contact and tell the medics what I am allergic to.",
      ],
      dontList: [
        "Do not give me food or drink.",
        "Do not make me stand or walk.",
        "Stay with me even if I seem to feel better.",
      ],
      flagNote: "List the specific allergens here (nuts, medication, or insect stings).",
      rescueMeds: "Adrenaline auto-injector. Specify where it is, for example in the outer pocket of the backpack.",
    },
  },
  kk: {
    autism: {
      label: "Аутизм (АСБ)",
      description: "Аз сөйлейді, шуға сезімтал, сөйлесуге арналған суреттер бар",
      summary: "Менде аутизм бар. Аз сөйлеймін, шулы жерде абдырап қалуым мүмкін. Жалғыз болсам, адасып кеттім.",
      doList: [
        "Сабырмен, бәсең дауыспен сөйлеп, осы экранды көрсетіңіз.",
        "Жолдан және көпшіліктен алыс, тыныш жерге баруға көмектесіңіз.",
        "Қызыл батырмамен жақыныма қоңырау шалыңыз. Ол келгенше жанымда болыңыз.",
      ],
      dontList: [
        "Қолымнан кенеттен ұстамаңыз және ескертусіз құшақтамаңыз.",
        "Айқайламаңыз, көзіме жарық түсірмеңіз, айналама адам жинамаңыз.",
        "Тамақ немесе дәрі бермес бұрын ата-анама қоңырау шалыңыз.",
      ],
      flagNote: "Қатты дыбыс пен ашық жарыққа сезімтал.",
      rescueMeds: "",
    },
    epilepsy: {
      label: "Эпилепсия",
      description: "Ұстама кезіндегі алғашқы көмек және бес минуттық таймер",
      summary: "Менде эпилепсия бар. Ұстама басталса, төмендегі батырмамен уақытты белгілеп, жақыныма қоңырау шалыңыз.",
      doList: [
        "Ұстама басталғанын белгілеу батырмасын басып, таймерді қосыңыз.",
        "Қатты заттарды алыстатып, басымның астына жұмсақ нәрсе қойыңыз.",
        "Құрысу тоқтағанда, мені абайлап қырыма жатқызып, жанымда болыңыз.",
      ],
      dontList: [
        "Аузыма ештеңе салмаңыз және тісімді ашуға тырыспаңыз.",
        "Құрысу кезінде қол-аяғымды ұстап тұрмаңыз.",
        "Толық есімді жиғанша су немесе дәрі бермеңіз.",
      ],
      flagNote: "Ұстама бес минуттан асса, 103 нөмірімен жедел жәрдем шақырыңыз.",
      rescueMeds: "",
    },
    diabetes: {
      label: "1-типті диабет",
      description: "Қандағы қант төмендегенде (гипогликемия) көрсетілетін көмек",
      summary: "Менде 1-типті диабет бар. Әлсіресем, дірілдесем, шатасып сөйлесем немесе есімнен тансам, тез көмек көрсетіңіз.",
      doList: [
        "Есім анық болып, жұта алсам, тәтті шырын, қант немесе кәмпит беріңіз (сөмкемді тексеріңіз).",
        "Жоғарыдағы қызыл батырмамен жақыныма қоңырау шалыңыз.",
        "Есімнен танған болсам, дереу 103 нөміріне қоңырау шалып, 1-типті диабетім бар екенін айтыңыз.",
      ],
      dontList: [
        "Дәрігердің немесе ата-анамның көмегінсіз өз бетіңізше инсулин екпеңіз.",
        "Есімнен танған болсам, тамақ немесе сусын бермеңіз.",
        "Жағдайым жақсарса да, жалғыз қалдырмаңыз.",
      ],
      flagNote: "Инсулинге тәуелді 1-типті диабет. Қандағы қант төмендеуі мүмкін.",
      rescueMeds: "",
    },
    allergy: {
      label: "Ауыр аллергия",
      description: "Анафилаксия қаупі, шұғыл дәріні өзімен бірге алып жүреді",
      summary: "Менде ауыр аллергия бар. Ісінуім немесе тыныс алуым қиындауы мүмкін. Тыныс алуым қиындаса немесе бөртпе шықса, дереу 103 нөміріне қоңырау шалыңыз.",
      doList: [
        "Тыныс алуым қиындаса, ернім не тілім ісінсе немесе әлсіресем, дереу 103 нөміріне қоңырау шалыңыз.",
        "Менде адреналин автоинъекторы бар. Ата-анамды күтпей, құрылғыдағы нұсқаулық бойынша қолдануға көмектесіңіз.",
        "Тыныс алуым қиындаса, ақырын отыруға көмектесіңіз. Әлсіресем немесе басым айналса, жатқызып, аяқтарымды көтеріңіз.",
        "Жақыныма қоңырау шалып, медицина қызметкерлеріне неге аллергиям бар екенін айтыңыз.",
      ],
      dontList: [
        "Тамақ немесе сусын бермеңіз.",
        "Тұрғызбаңыз және жүргізбеңіз.",
        "Жағдайым жақсарса да, жалғыз қалдырмаңыз.",
      ],
      flagNote: "Нақты аллергендерді көрсетіңіз (жаңғақ, дәрі немесе жәндік шағуы).",
      rescueMeds: "Адреналин автоинъекторы. Қайда тұрғанын көрсетіңіз, мысалы, сөмкенің сыртқы қалтасында.",
    },
  },
};
