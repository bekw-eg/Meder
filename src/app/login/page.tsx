import type { Metadata } from "next";
import Link from "next/link";
import { AuthForms } from "./auth-forms";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "";
  const linkError = params.error === "confirm" || params.error === "reset" ? params.error : null;

  return (
    <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <Link href="/" className="text-xl font-bold text-brand-strong">
        Meder
      </Link>
      <h1 className="mt-6 text-2xl font-bold">Кабинет родителя</h1>
      <p className="mt-2 text-muted">
        Здесь вы создаёте карточку, печатаете QR и смотрите, когда карточку
        открывали.
      </p>
      <div className="mt-6">
        <AuthForms next={next} linkError={linkError} />
      </div>
    </main>
  );
}
