/**
 * Ссылки «написать» для главного контакта: SMS и WhatsApp с готовым текстом.
 * Чистые функции — покрыты тестами.
 */

function digits(phone: string): string {
  return phone.replace(/[^0-9]/g, "");
}

/**
 * sms:<номер>?&body=<текст> — такую форму понимают и iOS, и Android.
 */
export function smsHref(phone: string, text: string): string {
  const cleaned = phone.replace(/[^0-9+]/g, "").replace(/(?!^)\+/g, "");
  return `sms:${cleaned}?&body=${encodeURIComponent(text)}`;
}

/**
 * wa.me требует международный номер без «+». Казахстанский местный формат
 * 8XXXXXXXXXX переводим в 7XXXXXXXXXX. Номер без кода страны (меньше 11 цифр)
 * не угадываем — кнопку WhatsApp тогда не показываем (null).
 */
export function whatsappHref(phone: string, text: string): string | null {
  let d = digits(phone);
  const international = phone.trim().startsWith("+");
  if (!international && d.length === 11 && d.startsWith("8")) d = `7${d.slice(1)}`;
  if (d.length < 11 || d.length > 15) return null;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
