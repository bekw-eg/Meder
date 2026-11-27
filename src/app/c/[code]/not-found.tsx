import { EmergencyNumbers } from "./emergency-numbers";

export default function CardNotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">Карточка не найдена или отключена</h1>
      <p className="mt-3 text-lg">
        Возможно, владелец перевыпустил QR-код или отключил карточку. Если
        человеку рядом нужна помощь — звоните в экстренные службы.
      </p>
      <EmergencyNumbers />
    </main>
  );
}
