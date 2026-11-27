/** Экстренные номера Казахстана. */
export function EmergencyNumbers() {
  return (
    <section aria-labelledby="emergency" className="mt-8 rounded-2xl border-2 border-line p-4">
      <h2 id="emergency" className="text-lg font-bold">
        Экстренные службы
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <a
          href="tel:103"
          className="flex min-h-14 flex-col items-center justify-center rounded-xl bg-surface font-semibold hover:bg-line"
        >
          <span className="text-2xl font-bold">103</span>
          <span className="text-sm">Скорая помощь</span>
        </a>
        <a
          href="tel:112"
          className="flex min-h-14 flex-col items-center justify-center rounded-xl bg-surface font-semibold hover:bg-line"
        >
          <span className="text-2xl font-bold">112</span>
          <span className="text-sm">Единая служба</span>
        </a>
      </div>
    </section>
  );
}
