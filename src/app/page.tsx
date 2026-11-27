import Link from "next/link";

const steps = [
  {
    title: "Родитель заполняет карточку",
    text: "Главное о человеке в 1–2 фразах, что делать и чего не делать, кому звонить. Медицинские детали можно скрыть за ПИН-кодом для медика.",
  },
  {
    title: "Печатает QR",
    text: "Наклейка на рюкзак, бирка на одежду или браслет. Код можно перевыпустить или отключить, если его потеряли.",
  },
  {
    title: "Любой может помочь",
    text: "Охранник, прохожий или медик наводит камеру телефона на QR — и без установки приложения видит инструкцию и кнопку звонка.",
  },
  {
    title: "Родитель узнаёт сразу",
    text: "При каждом открытии карточки приходит сообщение в Telegram. Геопозиция — только если сканирующий сам нажмёт кнопку и разрешит её.",
  },
];

export default function Home() {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4">
          <span className="text-xl font-bold tracking-tight text-brand-strong">
            Meder
          </span>
          <Link
            href="/login"
            className="rounded-lg px-3 py-2 font-semibold text-brand-strong underline-offset-4 hover:underline"
          >
            Войти
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
          QR-карточка, которая говорит за человека, когда он не может
        </h1>
        <p className="mt-4 text-lg text-muted">
          Для детей и взрослых с аутизмом, ДЦП, эпилепсией, кардиостимулятором и
          другими особыми потребностями. Если человек потерялся или ему стало
          плохо, любой рядом узнает, как помочь и кому позвонить.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/login"
            className="inline-flex min-h-14 items-center justify-center rounded-xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-strong"
          >
            Создать карточку
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-14 items-center justify-center rounded-xl border-2 border-brand px-6 text-lg font-semibold text-brand-strong hover:bg-brand-soft"
          >
            Как мы храним данные
          </Link>
        </div>

        <section aria-labelledby="how" className="mt-12">
          <h2 id="how" className="text-2xl font-bold">
            Как это работает
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {steps.map((step, i) => (
              <li
                key={step.title}
                className="rounded-2xl border border-line bg-surface p-5"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-9 items-center justify-center rounded-full bg-brand text-lg font-bold text-white"
                >
                  {i + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-1 text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="privacy"
          className="mt-12 rounded-2xl bg-brand-soft p-5"
        >
          <h2 id="privacy" className="text-xl font-bold">
            Без постоянной слежки
          </h2>
          <p className="mt-2">
            Meder не отслеживает человека. Родитель получает сигнал только в
            момент, когда кто-то открыл карточку. Это осознанный выбор ради
            приватности.
          </p>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted">
          <span>Meder — MVP для Smart Nomad Startup Battle 2026</span>
          <Link href="/privacy" className="underline underline-offset-4">
            Политика конфиденциальности
          </Link>
        </div>
      </footer>
    </>
  );
}
