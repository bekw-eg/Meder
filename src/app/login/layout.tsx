/** Вход и регистрация пока только на русском: подсказываем это скринридерам. */
export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return (
    <div lang="ru" className="contents">
      {children}
    </div>
  );
}
