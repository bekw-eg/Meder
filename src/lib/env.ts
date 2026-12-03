/**
 * Доступ к переменным окружения с понятной ошибкой, если что-то не задано.
 * NEXT_PUBLIC_* читаются буквально (process.env.NEXT_PUBLIC_X), чтобы Next
 * мог подставить их в клиентский бандл.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Не задана переменная окружения ${name}. Скопируйте .env.example в .env.local и заполните её.`,
    );
  }
  return value;
}

export function publicSupabaseEnv() {
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    anonKey: required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  };
}

/**
 * Адрес сайта для QR, NFC-меток и ссылок в письмах. В продакшене (Vercel)
 * без NEXT_PUBLIC_SITE_URL падаем: иначе напечатанные наклейки молча вели бы
 * на localhost. В превью Vercel — адрес этого деплоя, локально — localhost.
 */
export function siteUrl(
  env: Record<string, string | undefined> = {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_URL: process.env.VERCEL_URL,
  },
): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  if (env.VERCEL_ENV === "production") {
    throw new Error("Не задана переменная окружения NEXT_PUBLIC_SITE_URL: QR и NFC вели бы на localhost.");
  }
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`;
  return "http://localhost:3000";
}
