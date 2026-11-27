/**
 * В журнал пишем не полный User-Agent, а грубое описание устройства
 * («Android · Chrome») — этого достаточно владельцу и не собирает лишнего.
 */
export function shortUserAgent(ua: string | null | undefined): string | null {
  if (!ua) return null;

  let os = "Другое устройство";
  if (/iPhone|iPad|iPod/i.test(ua)) os = /iPad/i.test(ua) ? "iPad" : "iPhone";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "Mac";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "";
  if (/YaBrowser/i.test(ua)) browser = "Яндекс Браузер";
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Firefox|FxiOS/i.test(ua)) browser = "Firefox";
  else if (/Chrome|CriOS/i.test(ua)) browser = "Chrome";
  else if (/Safari/i.test(ua)) browser = "Safari";

  return (browser ? `${os} · ${browser}` : os).slice(0, 120);
}

/**
 * Боты превью ссылок (Telegram, WhatsApp и т. п.) открывают ссылку сами,
 * когда её пересылают. Такие открытия не считаем сканированием.
 */
const BOT_PATTERN =
  /bot\b|bot\/|crawler|spider|preview|facebookexternalhit|WhatsApp|TelegramBot|Slackbot|Discordbot|vkShare|Twitterbot|LinkedInBot|SkypeUriPreview|curl\/|wget\/|python-requests|HeadlessChrome/i;

export function isLikelyBot(ua: string | null | undefined): boolean {
  if (!ua) return true;
  return BOT_PATTERN.test(ua);
}
