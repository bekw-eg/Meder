import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Вход и регистрация пока только на русском: подсказываем это скринридерам. */
export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return (
    <div lang="ru" className="contents">
      {children}
    </div>
  );
}
