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
      <h1 className="mt-2 text-2xl font-bold">{dict.notFound.title}</h1>
      <p className="mt-3 text-lg">{dict.notFound.text}</p>
      <EmergencyNumbers />
    </main>
  );
}
