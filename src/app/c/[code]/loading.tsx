export default function CardLoading() {
  return (
    <main
      id="main"
      className="mx-auto w-full max-w-xl flex-1 px-4 pb-12 pt-5"
      role="status"
      aria-busy="true"
      aria-label="Загрузка карточки"
    >
      <span className="sr-only">Загружаем экстренную карточку…</span>

      <div aria-hidden="true" className="space-y-5">
        <div className="h-8 w-52 animate-pulse rounded-full bg-paper-2" />

        <div className="sticker-card p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="size-20 shrink-0 animate-pulse rounded-2xl bg-paper-2" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-8 w-44 animate-pulse rounded-xl bg-paper-2" />
              <div className="h-5 w-28 animate-pulse rounded-xl bg-paper-2" />
            </div>
          </div>
          <div className="mt-4 border-t border-rule pt-4">
            <div className="h-6 w-full animate-pulse rounded-xl bg-paper-2" />
          </div>
        </div>

        <div className="h-16 w-full animate-pulse rounded-full bg-paper-2" />

        <div className="space-y-2.5 pt-1">
          <div className="h-7 w-32 animate-pulse rounded-xl bg-paper-2" />
          <div className="sticker-card h-16 animate-pulse bg-paper-2/60" />
          <div className="sticker-card h-16 animate-pulse bg-paper-2/60" />
        </div>
      </div>
    </main>
  );
}
