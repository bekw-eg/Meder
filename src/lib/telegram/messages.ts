import type { ScanAccessLevel } from "@/lib/card-view";
import { fmt, type Locale } from "@/lib/i18n";
import { formatAstana } from "@/lib/time";
import { formatDuration, type SeizureEvent } from "@/lib/seizure";
import { minutesUntil } from "@/lib/bracelet";
import { TELEGRAM_TRANSLATIONS } from "./translations";

/** Тексты сообщений бота (parse_mode: HTML). Чистые функции — покрыты тестами. */

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function mapUrl(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function scanMessage(
  personName: string,
  at: Date,
  level: ScanAccessLevel,
  missing = false,
  locale: Locale = "ru",
  sound = false,
): string {
  const who = escapeHtml(personName);
  const when = formatAstana(at);
  if (locale !== "ru") {
    const t = TELEGRAM_TRANSLATIONS[locale];
    const text = level === "emergency" ? t.emergency : level === "medic" ? t.medic :
      missing ? t.missing : sound ? t.opened : `${t.opened}\n${t.quiet}`;
    return fmt(text, { who, when: `${when} (Astana)` });
  }
  if (level === "emergency") {
    return (
      `🚨 <b>Срочно:</b> медицинские данные <b>${who}</b> открыли через экстренный доступ — ${when} (Астана).\n` +
      `Скорее всего, человеку нужна помощь и рядом медик. Держите телефон под рукой: вам могут позвонить.`
    );
  }
  if (level === "medic") {
    return `🩺 Карточку <b>${who}</b> открыли с ПИН-кодом медика — ${when} (Астана).`;
  }
  if (missing) {
    return (
      `🚨 <b>Режим «Пропал»:</b> карточку <b>${who}</b> только что открыли — ${when} (Астана).\n` +
      `Похоже, кто-то сейчас рядом. На странице ему предложено позвонить вам и отправить местоположение.`
    );
  }
  const opened = `Карточку <b>${who}</b> открыли — ${when} (Астана).`;
  return sound ? opened : `${opened}\nЭто тихое уведомление. Если человек рядом позвонит, откроет медданные или отправит местоположение, придёт срочное сообщение.`;
}

export type CallTarget = "contact" | "103" | "112";

export function callMessage(personName: string, at: Date, target: CallTarget, contactName: string | null, locale: Locale = "ru"): string {
  const who = escapeHtml(personName);
  const when = formatAstana(at);
  const whom = contactName ? ` — ${escapeHtml(contactName)}` : "";
  if (locale !== "ru") {
    const t = TELEGRAM_TRANSLATIONS[locale];
    return fmt(target === "contact" ? t.call : t.callEmergency, { who, when: `${when} (Astana)`, contact: whom, target });
  }
  if (target === "contact") {
    return `📞 <b>Срочно:</b> человек рядом с <b>${who}</b> звонит главному контакту${whom} — ${when} (Астана).`;
  }
  return (
    `🚑 <b>Срочно:</b> человек рядом с <b>${who}</b> вызывает ${target} — ${when} (Астана).\n` +
    `Скорее всего, нужна экстренная помощь.`
  );
}

export function locationMessage(
  personName: string,
  at: Date,
  lat: number,
  lng: number,
  accuracyM: number | null,
  locale: Locale = "ru",
): string {
  if (locale !== "ru") {
    const t = TELEGRAM_TRANSLATIONS[locale];
    return fmt(t.location, {
      who: escapeHtml(personName), when: `${formatAstana(at)} (Astana)`, map: mapUrl(lat, lng),
      accuracy: accuracyM ? fmt(t.accuracy, { meters: Math.round(accuracyM) }) : "",
    });
  }
  const accuracy = accuracyM ? ` (точность ±${Math.round(accuracyM)} м)` : "";
  return (
    `📍 Человек, открывший карточку <b>${escapeHtml(personName)}</b>, отправил своё местоположение — ` +
    `${formatAstana(at)} (Астана)${accuracy}:\n${mapUrl(lat, lng)}\n` +
    `Координаты передал браузер этого человека, Meder их не проверяет. Уточните место по телефону.`
  );
}

/** Первое срочное событие сверх часового потолка по карточке. Дальше — тишина. */
export function floodMessage(personName: string, at: Date, locale: Locale = "ru"): string {
  if (locale !== "ru") {
    return fmt(TELEGRAM_TRANSLATIONS[locale].flood, { who: escapeHtml(personName), when: `${formatAstana(at)} (Astana)` });
  }
  return (
    `⚠️ По карточке <b>${escapeHtml(personName)}</b> слишком много срочных событий за последний час — ${formatAstana(at)} (Астана).\n` +
    `Возможно, кто-то балуется с QR-кодом. Следующие срочные уведомления по этой карточке приостановлены примерно на час. ` +
    `Все открытия видны в журнале в кабинете. Если наклейка попала в чужие руки, перевыпустите QR.`
  );
}

/** Предупреждение команде: очередь стоит или уведомления не доходят. */
export function outboxAlertMessage(
  health: { pending: number; oldestPendingS: number; failuresLastHour: number },
  at: Date,
): string {
  return (
    `🔴 Meder: уведомления Telegram не доходят — ${formatAstana(at)} (Астана).
` +
    `В очереди: ${health.pending}, самое старое ждёт ${Math.round(health.oldestPendingS / 60)} мин, ` +
    `недоставлено за час: ${health.failuresLastHour}.
` +
    `Проверьте Supabase, Telegram и запуски «Telegram outbox» в GitHub Actions.`
  );
}

/** Предупреждение команде: сообщения о браслетах не доходят. null — очередь не удалось проверить. */
export function teamOutboxAlertMessage(
  health: { pending: number; oldestPendingS: number; failuresLastHour: number } | null,
  at: Date,
): string {
  const state = health
    ? `В очереди: ${health.pending}, самое старое ждёт ${Math.round(health.oldestPendingS / 60)} мин, ` +
      `сбоев за час: ${health.failuresLastHour}.`
    : "Состояние очереди не удалось проверить.";
  return (
    `<b>Сбой Meder</b>\n` +
    `Сообщения команде о потерянных браслетах не доходят — ${formatAstana(at)} (Астана).\n` +
    `${state}\n` +
    `Проверьте, что бот есть в чате команды и TELEGRAM_ALERT_CHAT_ID верный, а также Supabase и запуски «Telegram outbox».`
  );
}

/** Неверные ПИН подряд: возможно, кто-то подбирает код медика. */
export function pinAttemptsMessage(personName: string, at: Date, attempts: number, locale: Locale = "ru"): string {
  if (locale !== "ru") {
    return fmt(TELEGRAM_TRANSLATIONS[locale].pin, { who: escapeHtml(personName), when: `${formatAstana(at)} (Astana)`, attempts });
  }
  return (
    `🔐 По карточке <b>${escapeHtml(personName)}</b> снова ввели неверный ПИН медика (попыток за сутки: ${attempts}) — ` +
    `${formatAstana(at)} (Астана).
` +
    `Если это не вы и не медик рядом с человеком, смените ПИН или перевыпустите QR в кабинете.`
  );
}

/**
 * Кто-то коснулся браслета, отмеченного потерянным. Владельцу и получателям.
 * pendingUntil — браслет ещё не заблокирован: карточка видна до этого времени.
 */
export function lostBraceletScanMessage(personName: string, at: Date, locale: Locale = "ru", pendingUntil: Date | null = null): string {
  const who = escapeHtml(personName);
  const minutes = pendingUntil ? minutesUntil(pendingUntil, at) : 0;
  if (locale !== "ru") {
    const t = TELEGRAM_TRANSLATIONS[locale];
    const values = { who, minutes, when: `${formatAstana(at)} (Astana)`, until: pendingUntil ? `${formatAstana(pendingUntil)} (Astana)` : "" };
    return fmt(pendingUntil ? t.braceletPending : t.braceletScan, values);
  }
  if (pendingUntil) {
    return (
      `<b>Срочно: открыли потерянный браслет</b>\n` +
      `Браслет <b>${who}</b>, отмеченный потерянным, только что открыли — ${formatAstana(at)} (Астана).\n` +
      `Карточка пока видна. До блокировки осталось ${minutes} мин: браслет заблокируется в ${formatAstana(pendingUntil)} (Астана).\n` +
      `Если браслет на человеке, нажмите «Браслет нашёлся» на странице QR в кабинете.`
    );
  }
  return (
    `<b>Открыли потерянный браслет</b>\n` +
    `Кто-то коснулся потерянного браслета <b>${who}</b> — ${formatAstana(at)} (Астана).\n` +
    `Данные карточки остались скрыты. Если браслет вернулся, отметьте «Браслет нашёлся» на странице QR в кабинете.`
  );
}

export type BraceletTeamEvent = "lost" | "found" | "reissued" | "scan";

/** Команде Meder о браслете: владелец разрешил, команда сама с ним свяжется. */
export function braceletTeamMessage(
  event: BraceletTeamEvent,
  params: {
    personName: string;
    ownerName: string | null;
    ownerEmail: string | null;
    cardId: string;
    /** Браслет ещё не заблокирован: когда заблокируется. */
    blockAt?: Date | null;
  },
  at: Date,
): string {
  const who = escapeHtml(params.personName);
  const when = `${formatAstana(at)} (Астана)`;
  const until = params.blockAt
    ? `\nКарточка пока видна. До блокировки осталось ${minutesUntil(params.blockAt, at)} мин: браслет заблокируется в ${formatAstana(params.blockAt)} (Астана), если владелец не отменит.`
    : "";
  const head =
    event === "lost" ? `<b>Браслет потерян</b>\nВладелец отметил потерю браслета карточки <b>${who}</b> — ${when}.${until}` :
    event === "found" ? `<b>Браслет нашёлся</b>\nВладелец снял отметку о потере у карточки <b>${who}</b> — ${when}.` :
    event === "reissued" ? `<b>Новый код браслета</b>\nВладелец карточки <b>${who}</b> выпустил новый код, старый браслет отключён — ${when}.` :
    `<b>Открыли потерянный браслет</b>\nКто-то коснулся браслета карточки <b>${who}</b> — ${when}.${until || "\nДанные скрыты."}`;
  const owner = [params.ownerName, params.ownerEmail].filter(Boolean).map((v) => escapeHtml(v as string)).join(" · ");
  return `${head}\nВладелец: ${owner || "—"}\nКарточка: <code>${escapeHtml(params.cardId)}</code>`;
}

export const BOT_TEXT = {
  linked:
    "Готово! Telegram привязан к вашему кабинету Meder. Сюда будут приходить сообщения, когда кто-то откроет вашу карточку.",
  badCode:
    "Код не подошёл или устарел. Попросите новую ссылку: она создаётся в кабинете Meder, в разделе «Telegram».",
  linkConflict: "У чата или кабинета уже есть другая привязка. Отключите старую привязку перед подключением.",
  help:
    "Это бот Meder. Он присылает уведомления, когда кто-то открывает QR-карточку.\n\n" +
    "Чтобы подключить уведомления, откройте в кабинете Meder раздел «Telegram» и нажмите ссылку оттуда.\n" +
    "Отключить уведомления: /stop",
  stopped: "Уведомления отключены. Подключить снова можно по новой ссылке из кабинета Meder.",
  notLinked: "Этот чат не получает уведомлений Meder.",
  tooManyRecipients: "У этого кабинета уже максимум получателей. Попросите владельца удалить кого-то в кабинете Meder.",
  privateOnly: "Подключать уведомления можно только в личном чате с ботом.",
  test: "Тестовое сообщение Meder: уведомления работают.",
} as const;

export function getBotText(locale: Locale) {
  return locale === "ru" ? BOT_TEXT : TELEGRAM_TRANSLATIONS[locale].bot;
}

/** Ответ приглашённому получателю после /start. */
export function recipientLinkedMessage(label: string, locale: Locale = "ru"): string {
  if (locale !== "ru") return fmt(TELEGRAM_TRANSLATIONS[locale].recipient, { label: escapeHtml(label) });
  return (
    `Готово! Вы будете получать уведомления Meder как «${escapeHtml(label)}»: ` +
    "когда кто-то откроет QR-карточку, нажмёт «Позвонить» или отправит геопозицию.\n\nОтключить: /stop"
  );
}

/** Таймер приступа на карточке: начало и превышение порога — срочно, конец — итог. */
export function seizureMessage(
  personName: string,
  at: Date,
  event: SeizureEvent,
  info: { minutes: number; durationS?: number | null },
  locale: Locale = "ru",
): string {
  const who = escapeHtml(personName);
  const when = formatAstana(at);
  if (locale !== "ru") {
    const t = TELEGRAM_TRANSLATIONS[locale];
    return fmt(event === "start" ? t.seizureStart : event === "overdue" ? t.seizureOverdue : t.seizureEnd, {
      who, when: `${when} (Astana)`, minutes: info.minutes,
      duration: info.durationS == null ? "" : fmt(t.duration, { time: formatDuration(info.durationS) }),
    });
  }
  if (event === "start") {
    return (
      `⏱ <b>Срочно:</b> человек рядом с <b>${who}</b> отметил начало приступа — ${when} (Астана).\n` +
      `На его экране идёт таймер; если приступ продлится дольше ${info.minutes} мин, ему предложат вызвать 103.`
    );
  }
  if (event === "overdue") {
    return (
      `🚑 <b>Срочно:</b> приступ у <b>${who}</b> длится дольше ${info.minutes} мин — ${when} (Астана).\n` +
      `Человеку рядом показана кнопка вызова 103.`
    );
  }
  const duration = info.durationS != null ? `, длился ${formatDuration(info.durationS)}` : "";
  return `✅ Приступ у <b>${who}</b> закончился${duration} — ${when} (Астана).`;
}
