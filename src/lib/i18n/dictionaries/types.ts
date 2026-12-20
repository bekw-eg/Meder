import type { CommunicatorItem } from "@/lib/communicator";
import type { MedicalFlagType } from "@/lib/card-view";

export interface PrivacyItem {
  lead?: string;
  text: string;
}

export interface PrivacySection {
  title: string;
  paragraphs?: string[];
  items?: PrivacyItem[];
}

/** Все строки интерфейса, который видит человек без входа. Один тип на три языка. */
export interface Dictionary {
  meta: { title: string; description: string };
  common: {
    footer: string;
    skipLink: string;
    language: string;
    login: string;
    backHome: string;
    accountDeleted: string;
  };
  landing: {
    second: string;
    highlight: string;
    who: string;
    access: string;
    cta: string;
    note: string;
    audience: { title: string; text: string }[];
    levels: { title: string; text: string }[];
    title: string;
    intro: string;
    create: string;
    demoButton: string;
    reassurance: string;
    heroPreview: {
      statusBadge: string;
      medicBadge: string;
      personName: string;
      personHint: string;
      doItem: string;
      dontItem: string;
      callCta: string;
      openLabel: string;
      qrCaption: string;
      qrHint: string;
    };
    howTitle: string;
    steps: { title: string; text: string }[];
    faqTitle: string;
    faq: { q: string; a: string }[];
    noTrackTitle: string;
    noTrackText: string;
    footer: string;
    privacyLink: string;
  };
  demo: {
    metaTitle: string;
    metaDescription: string;
    bannerTitle: string;
    bannerText: string;
    createCta: string;
    messageDemoMessage: string;
    callDemoMessage: string;
    locationDemoMessage: string;
  };
  card: {
    pageTitle: string;
    badge: string;
    medicJump: string;
    previewBanner: string;
    photoAlt: string;
    call: string;
    missingTitle: string;
    missingText: string;
    messageHint: string;
    messageText: string;
    smsButton: string;
    whatsappButton: string;
    smsAriaLabel: string;
    whatsappAriaLabel: string;
    contactFamily: string;
    noContact: string;
    doTitle: string;
    dontTitle: string;
    flagsTitle: string;
    footerNote: string;
    disclaimer: string;
    yearOfBirth: string;
    ageApprox: string;
    ageUnitOne: string;
    ageUnitOther: string;
    ageUnitExactOne: string;
    ageUnitExactFew: string;
    ageUnitExactMany: string;
  };
  medic: {
    open: string;
    label: string;
    hint: string;
    submit: string;
    cancel: string;
    loading: string;
    resultTitle: string;
    birthYear: string;
    birthDate: string;
    weight: string;
    updatedAt: string;
    criticalTitle: string;
    rescueMedsTitle: string;
    medicationsTitle: string;
    noFlags: string;
    allContacts: string;
    breakGlass: {
      open: string;
      title: string;
      text: string;
      confirm: string;
      cancel: string;
      loading: string;
      error: string;
    };
    errors: {
      wrong_pin: string;
      too_many_attempts: string;
      not_found: string;
      bad_request: string;
      unavailable: string;
      generic: string;
      network: string;
      not_available: string;
    };
  };
  seizure: {
    open: string;
    title: string;
    thresholdNote: string;
    overdueTitle: string;
    call103: string;
    steps: string[];
    stop: string;
    doneTitle: string;
    doneText: string;
    close: string;
    demoSkip: string;
    demoNote: string;
    notesTitle: string;
    noteFall: string;
    noteBreathing: string;
    noteRepeated: string;
    summaryHeading: string;
    startedLabel: string;
    endedLabel: string;
    durationLabel: string;
    overdueBadge: string;
    lastBanner: string;
    showDoctor: string;
    clearSummary: string;
  };
  communicator: {
    open: string;
    assist: string;
    standalone: string;
    title: string;
    hint: string;
    selection: string;
    voice: {
      onTap: string;
      language: string;
      speak: string;
      stop: string;
      unavailable: string;
      ownerHint: string;
    };
    remove: string;
    clear: string;
    show: string;
    presentation: string;
    back: string;
    close: string;
    items: Record<CommunicatorItem, string>;
  };
  location: {
    button: string;
    locating: string;
    sending: string;
    sentLabel: string;
    hint: string;
    /** Предпросмотр владельца: почему кнопка не активна. */
    previewHint: string;
    unavailableHint: string;
    messages: {
      delivered: string;
      queued: string;
      not_linked: string;
      recorded: string;
      failed: string;
      denied: string;
      unavailable: string;
      already_sent: string;
      scan_required: string;
    };
  };
  emergency: { title: string; ambulance: string; unified: string };
  notFound: { title: string; text: string };
  lostBracelet: { title: string; hidden: string; notified: string; helpTitle: string; ownerPreview: string };
  pageNotFound: {
    title: string;
    text: string;
    homeCta: string;
    demoCta: string;
  };
  flags: Record<MedicalFlagType, string>;
  privacy: {
    metaTitle: string;
    heading: string;
    lead: string;
    sections: PrivacySection[];
  };
}

export type MedicLabels = Dictionary["medic"];
export type CommunicatorLabels = Dictionary["communicator"];
export type SeizureLabels = Dictionary["seizure"];
export type LocationLabels = Dictionary["location"];
