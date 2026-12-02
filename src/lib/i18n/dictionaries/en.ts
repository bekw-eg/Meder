import type { Dictionary } from "./types";

export const en: Dictionary = {
  meta: {
    title: "Meder — QR emergency card",
    description:
      "A QR sticker or bracelet for a person with special needs: anyone who scans the code sees what to do and who to call.",
  },
  common: {
    skipLink: "Skip to content",
    language: "Language",
    login: "Sign in",
    backHome: "← Back to home",
    dashboardRuOnly: "The parent dashboard is currently available in Russian only.",
    accountDeleted: "Your account and all cards have been permanently deleted.",
  },
  landing: {
    title: "A QR card that speaks when a person can’t",
    intro:
      "For children and adults with autism, epilepsy, cerebral palsy and other special needs. One camera scan shows how to help and who to call.",
    create: "Create a card",
    demoButton: "See live example",
    reassurance: "Free · works without an app · 2-minute setup",
    heroPreview: {
      statusBadge: "Emergency card",
      medicBadge: "Medic access",
      personName: "Arman, 9 y.o.",
      personHint: "Autism · non-verbal, loud noise can overwhelm",
      doItem: "Speak calmly, show this screen and give one step of space",
      dontItem: "Do not grab arms or shine bright light in the eyes",
      callCta: "Call mom (Aigerim)",
      openLabel: "Open interactive example",
      qrCaption: "Point your camera to open the live example",
      qrHint: "Opens straight in your phone browser",
    },
    howTitle: "How it works",
    steps: [
      {
        title: "A parent fills in the card",
        text: "The key point about the person in 1–2 sentences, what to do and what not to do, who to call. Medical details are hidden from passers-by: a medic opens them with one tap, and you get an alert right away.",
      },
      {
        title: "Prints the QR",
        text: "A sticker for a backpack, a tag for clothes or a bracelet. The code can be reissued or switched off if it is lost.",
      },
      {
        title: "Anyone can help",
        text: "A guard, a passer-by or a medic points a phone camera at the QR and sees the instructions and a call button — no app to install.",
      },
      {
        title: "The parent finds out at once",
        text: "Every time the card is opened, a Telegram message arrives. Location is sent only if the person scanning taps the button and allows it.",
      },
    ],
    stepPreviews: {
      stickerTitle: "Emergency card",
      stickerCaption: "Scan with camera",
      tgSender: "Meder Bot",
      tgTime: "just now",
      tgTitle: "“Arman” card was opened",
      tgMeta: "Android · Chrome · location not shared",
    },
    faqTitle: "Frequently asked questions",
    faq: [
      {
        q: "How much does it cost?",
        a: "Meder is completely free for parents and families. Creating cards, printing stickers, and receiving Telegram notifications require no subscription.",
      },
      {
        q: "Does a passer-by need to install an app?",
        a: "No. Any standard phone camera works — the card opens straight in the browser with no sign-up or extra steps.",
      },
      {
        q: "What can I print the QR code on?",
        a: "The dashboard includes ready-to-print layouts: a 7×7 cm single sticker, an A4 sheet of 12 stickers, and a high-resolution PNG for badges, keychains, or bracelets.",
      },
      {
        q: "What is public and what stays hidden?",
        a: "Anyone sees only the name, short what-to-do / what-not-to-do guidance, and the main contact. Medical details, birth year, and extra contacts are hidden: a medic opens them with the emergency access button (you get an urgent alert right away) or with a PIN, if you chose that mode.",
      },
      {
        q: "What if the sticker or bracelet is lost?",
        a: "Disable or reissue the QR code in your dashboard with one click — the lost sticker stops working immediately.",
      },
    ],
    noTrackTitle: "No constant tracking",
    noTrackText:
      "Meder does not track the person. The parent gets a signal only at the moment someone opens the card. This is a deliberate choice for privacy.",
    footer: "Meder — free QR emergency cards for children and adults with special needs.",
    privacyLink: "Privacy policy",
  },
  demo: {
    metaTitle: "Emergency card example",
    metaDescription:
      "Interactive demo of a Meder QR emergency card: help instructions, safe demo call/location buttons and emergency medic access.",
    bannerTitle: "Interactive card example",
    bannerText:
      "This is an example emergency card. Try tapping the buttons, including “I'm a medic”.",
    createCta: "Create your own card",
    messageDemoMessage: "Demo mode: on a real card, this opens SMS or WhatsApp with a ready-made message to the parent.",
    callDemoMessage:
      "Demo mode: on a real card, this immediately starts a call to +7 700 000 00 00.",
    locationDemoMessage:
      "Demo mode: on a real card, coordinates are sent to the parent via Telegram only after you grant browser permission.",
  },
  card: {
    pageTitle: "Emergency card",
    badge: "Emergency card · Meder",
    medicJump: "For medics ↓",
    previewBanner:
      "Preview: you are the owner of this card. This view is not logged and not sent to Telegram, so the “Send my location” button is hidden.",
    photoAlt: "Photo: {name}",
    call: "Call: {name}",
    missingTitle: "This person is missing — family is searching",
    missingText:
      "Please stay with them and call using the button below. If you can, send your location — the parents will see it on a map right away.",
    messageHint: "Can't get through? Send a ready-made message:",
    messageText: "Hello! I'm writing via the Meder QR card: I'm with {name} right now. Please call me back at this number.",
    smsButton: "SMS",
    whatsappButton: "WhatsApp",
    smsAriaLabel: "Text by SMS: {name}",
    whatsappAriaLabel: "Message on WhatsApp: {name}",
    noContact: "No contact is listed. Call 112.",
    doTitle: "What to do",
    dontTitle: "What not to do",
    flagsTitle: "Important to know",
    footerNote:
      "This card was filled in by a parent or a close person. Medical data is hidden from casual view: a medic can open it, and the parent learns about it right away. If the parent has connected Telegram, they get a message when the card is opened. Your location is never sent unless you tap the button and allow it.",
    yearOfBirth: "Born {year}",
    ageApprox: "(about {age} {unit})",
    ageUnitOne: "years old",
    ageUnitOther: "years old",
    ageUnitExactOne: "year old",
    ageUnitExactFew: "years old",
    ageUnitExactMany: "years old",
  },
  medic: {
    open: "I'm a medic — enter code",
    label: "Medic code",
    hint: "The parent or a close person gives you the code.",
    submit: "Show medical data",
    cancel: "Cancel",
    loading: "Checking…",
    resultTitle: "Data for medics",
    birthYear: "Year of birth: {year}",
    birthDate: "Date of birth: {date}",
    weight: "Weight: {kg} kg",
    updatedAt: "Updated: {date}",
    criticalTitle: "Critical alert (allergy / contraindications)",
    rescueMedsTitle: "Emergency medication on hand",
    medicationsTitle: "Regular medications",
    noFlags: "No medical flags listed.",
    allContacts: "All contacts",
    breakGlass: {
      open: "I'm a medic — open medical data",
      title: "Open medical data?",
      text: "Open it only if the person needs help. The parent gets an urgent alert right away, and the access is recorded in the log.",
      confirm: "Yes, open",
      cancel: "Cancel",
      loading: "Opening…",
      error: "Could not open the data. Please try again.",
    },
    errors: {
      wrong_pin: "The code is wrong. Check the digits and try again.",
      too_many_attempts: "Too many attempts. Try again in 15 minutes.",
      not_found: "This card is no longer active.",
      bad_request: "Enter a code of 4–8 digits.",
      unavailable: "The service is temporarily unavailable. Try again later.",
      generic: "Could not check the code. Please try again.",
      network: "No connection. Please try again.",
      not_available: "Emergency access is turned off for this card.",
    },
  },
  seizure: {
    open: "Seizure started — start the timer",
    title: "Seizure: timing it",
    thresholdNote: "If the seizure lasts longer than {minutes} min — call an ambulance (103).",
    overdueTitle: "Over {minutes} min — call an ambulance",
    call103: "Call 103",
    steps: [
      "Stay close and do not leave.",
      "Move hard and sharp objects away, put something soft under the head.",
      "Put nothing in the mouth and do not hold the arms or legs down.",
      "When the jerking stops, turn the person onto their side.",
    ],
    stop: "The seizure has stopped",
    doneTitle: "The seizure lasted {duration}",
    doneText: "Tell this to the medic. Stay close until the person comes round.",
    close: "Close",
    demoSkip: "Demo: skip ahead {minutes} min",
    demoNote: "Demo mode: nothing is sent to the parents.",
    notesTitle: "Note for the medic (optional)",
    noteFall: "Fall or head injury",
    noteBreathing: "Blue lips or breathing difficulty",
    noteRepeated: "Repeated seizure in a row",
    summaryHeading: "Summary for the ambulance crew",
    startedLabel: "Started: {time}",
    endedLabel: "Ended: {time}",
    durationLabel: "Duration: {duration}",
    overdueBadge: "Exceeded {minutes} min threshold",
    lastBanner: "Last seizure: {time} · {duration}",
    showDoctor: "Show to medic",
    clearSummary: "Clear",
  },
  communicator: {
    open: "Picture cards to communicate",
    title: "Show what you need",
    hint: "Tap a picture to open it full screen so people nearby can see it.",
    back: "Back to pictures",
    close: "Close",
    items: {
      pain: "It hurts",
      drink: "I'm thirsty",
      toilet: "Toilet",
      home: "Home",
      parent: "Mum / Dad",
      loud: "Too loud",
      scared: "I'm scared",
      tired: "I'm tired",
      yes: "Yes",
      no: "No",
      wait: "Please wait",
      help: "Help",
    },
  },
  location: {
    button: "Send my location to the parent",
    locating: "Finding your location…",
    sending: "Sending…",
    sentLabel: "Location sent",
    hint: "Your phone will ask for permission. The coordinates go to the parent once; nothing is sent without your consent.",
    messages: {
      delivered:
        "Done: your location was sent to the parent in Telegram. Please stay nearby and call them.",
      not_linked:
        "The parent has not connected Telegram notifications, so the coordinates were not sent. Please call using the button above.",
      failed: "Could not send. Please call the parent using the button above.",
      denied:
        "You did not allow location access — nothing was sent. You can simply call using the button above.",
      unavailable: "Your phone could not determine the location. Please call the parent using the button above.",
      already_sent: "The location was already sent from this opening of the card.",
    },
  },
  emergency: { title: "Emergency services", ambulance: "Ambulance", unified: "Unified emergency line" },
  notFound: {
    title: "Card not found or switched off",
    text: "The owner may have reissued the QR code or switched the card off. If the person next to you needs help, call the emergency services.",
  },
  pageNotFound: {
    title: "Page not found",
    text: "This link may be outdated or mistyped. You can go back to the home page or explore the live emergency card example.",
    homeCta: "Back to home",
    demoCta: "See live example",
  },
  flags: {
    pacemaker: "Pacemaker",
    epilepsy: "Epilepsy",
    autism: "Autism (ASD)",
    cerebral_palsy: "Cerebral palsy",
    diabetes: "Diabetes",
    allergy: "Allergy",
    other: "Other",
  },
  privacy: {
    metaTitle: "Privacy policy",
    heading: "How Meder handles data",
    lead: "Meder is built with privacy-by-design: we store only the minimum data needed for emergency help, hash the medic PIN with scrypt, isolate cards at the database row level (RLS), and let you delete everything permanently in one click.",
    sections: [
      {
        title: "What data we store",
        items: [
          { text: "Your email and password (the password only as a hash, kept by Supabase Auth)." },
          {
            text: "The card: the person's name, the key point, what to do and what not to do, year of birth (if you entered it), medical flags and contacts.",
          },
          { text: "The medic PIN (if you chose that mode) — only as a scrypt hash. We do not know the PIN itself." },
          {
            text: "The card's open log: time, access level (regular, medic with PIN, or emergency access), a rough device type (“Android · Chrome”). Coordinates only if the person who opened the card tapped the button and allowed location.",
          },
          { text: "If you connect Telegram — the id of your chat with the bot, to send notifications. If you invite other recipients — their chat ids and the names you gave them." },
        ],
      },
      {
        title: "Why",
        paragraphs: [
          "Only so that a person nearby can help and contact you, and so that you find out the card was opened. We do not sell data, show ads or use data to train models.",
        ],
      },
      {
        title: "Who sees what",
        items: [
          {
            lead: "Anyone who scanned the QR:",
            text: "the name, the key point, “what to do / what not to do”, the main contact and whatever you marked as visible to everyone.",
          },
          { lead: "A medic:", text: "additionally all medical flags, all contacts and the year of birth. In emergency access mode the data opens with the “I'm a medic” button, no code — technically anyone can tap it, so every such opening is logged and sent to you as an urgent alert at once. In PIN mode — only with the code." },
          { lead: "You:", text: "everything, including the open log." },
          {
            text: "Data is stored in a Supabase database with row-level access rules: other Meder users cannot see your cards.",
          },
        ],
      },
      {
        title: "No tracking",
        paragraphs: [
          "Meder does not track movements. A location is sent once and only when the person who opened the card chose to send it.",
        ],
      },
      {
        title: "If the QR is lost or stolen",
        paragraphs: [
          "In the dashboard you can switch the QR off or issue a new code — the old one stops working immediately. A stranger with the code sees only what you allowed everyone to see; medical details open only via emergency access (with an alert to you) or with the PIN.",
        ],
      },
      {
        title: "How to delete data",
        paragraphs: [
          "A card can be deleted on its page in the dashboard — together with its log. The whole account with all its data is deleted in the “Account” section. Deletion is permanent.",
        ],
      },
      {
        title: "Consent",
        paragraphs: [
          "A card can be created by the person themselves, their parent or legal guardian. Every time a card is saved, we ask you to explicitly confirm consent to storing and showing the data.",
        ],
      },
    ],
  },
};
