import { LanguageSwitcher } from "@/components/language-switcher";
import { getDict } from "@/lib/i18n/server";
import { EmergencyNumbers } from "./emergency-numbers";

export default async function CardNotFound() {
  const { dict } = await getDict();

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <div className="flex justify-end">
        <LanguageSwitcher />
      </div>
      <div className="sticker-card sticker-hover mt-4 p-6">
        <h1 className="font-display text-2xl text-ink">{dict.notFound.title}</h1>
        <p className="mt-3 text-lg font-medium text-ink-2">{dict.notFound.text}</p>
      </div>
      <EmergencyNumbers />
    </main>
  );
}
