import type { ScanAccessLevel } from "@/lib/card-view";
import { formatAstana } from "@/lib/time";
import { formatDuration, type SeizureEvent } from "@/lib/seizure";

/** Тексты сообщений бота (parse_mode: HTML). Чистые функции — покрыты тестами. */

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function mapUrl(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function scanMessage(personName: string, at: Date, level: ScanAccessLevel, missing = false): string {
  const who = escapeHtml(personName);
  const when = formatAstana(at);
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
  return (
    `Карточку <b>${who}</b> открыли — ${when} (Астана).\n` +
    `Это тихое уведомление. Если человек рядом позвонит, откроет медданные или отправит местоположение, придёт срочное сообщение.`
  );
}

export type CallTarget = "contact" | "103" | "112";

export function callMessage(personName: string, at: Date, target: CallTarget, contactName: string | null): string {
  const who = escapeHtml(personName);
  const when = formatAstana(at);
  if (target === "contact") {
    const whom = contactName ? ` — ${escapeHtml(contactName)}` : "";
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
): string {
  const accuracy = accuracyM ? ` (точность ±${Math.round(accuracyM)} м)` : "";
  return (
    `📍 Человек, открывший карточку <b>${escapeHtml(personName)}</b>, отправил своё местоположение — ` +
    `${formatAstana(at)} (Астана)${accuracy}:\n${mapUrl(lat, lng)}`
  );
}

/** Первое срочное событие сверх часового потолка по карточке. Дальше — тишина. */
export function floodMessage(personName: string, at: Date): string {
  return (
    `⚠️ По карточке <b>${escapeHtml(personName)}</b> слишком много срочных событий за последний час — ${formatAstana(at)} (Астана).\n` +
    `Возможно, кто-то балуется с QR-кодом. Следующие срочные уведомления по этой карточке приостановлены примерно на час. ` +
    `Все открытия видны в журнале в кабинете. Если наклейка попала в чужие руки, перевыпустите QR.`
  );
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

/** Ответ приглашённому получателю после /start. */
export function recipientLinkedMessage(label: string): string {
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
): string {
  const who = escapeHtml(personName);
  const when = formatAstana(at);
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
