import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { DeleteAccountForm } from "./delete-account-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Аккаунт" };

export default async function AccountPage() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-2xl font-bold">Аккаунт</h1>
        <dl className="mt-4 grid gap-2 sm:grid-cols-[12rem_1fr]">
          <dt className="font-semibold">Email</dt>
          <dd>{user.email}</dd>
          <dt className="font-semibold">Имя</dt>
          <dd>{profile?.display_name ?? <span className="text-muted">не указано</span>}</dd>
        </dl>
        <p className="mt-4 text-muted">
          Какие данные мы храним и кто их видит — в{" "}
          <Link href="/privacy" className="font-semibold text-brand-strong underline underline-offset-4">
            политике конфиденциальности
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="delete-title" className="rounded-2xl border-2 border-danger p-5">
        <h2 id="delete-title" className="text-xl font-bold text-danger-strong">
          Удалить аккаунт и все данные
        </h2>
        <p className="mt-1">
          Будут удалены навсегда: аккаунт, все карточки, контакты, медицинские метки,
          журнал открытий и привязка Telegram. Все QR-коды перестанут работать.
        </p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}
