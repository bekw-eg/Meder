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
    <div className="max-w-2xl space-y-9">
      <section className="sticker-card sticker-hover p-5 sm:p-6">
        <h1 className="font-display text-2xl text-ink sm:text-3xl">Аккаунт</h1>
        <dl className="mt-5 grid gap-3 sm:grid-cols-[11rem_1fr]">
          <dt className="font-extrabold text-ink">Email</dt>
          <dd className="font-semibold text-ink-2">{user.email}</dd>
          <dt className="font-extrabold text-ink">Имя</dt>
          <dd className="font-semibold text-ink-2">
            {profile?.display_name ?? <span className="text-muted">не указано</span>}
          </dd>
        </dl>
        <p className="mt-5 text-sm font-medium text-muted">
          Какие данные мы храним и кто их видит — в{" "}
          <Link
            href="/privacy"
            className="font-extrabold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
          >
            политике конфиденциальности
          </Link>
          .
        </p>
      </section>

      <section
        aria-labelledby="delete-title"
        className="sticker-card sticker-hover border-danger bg-danger-soft p-5 shadow-[5px_6px_0_var(--color-danger)] sm:p-6"
      >
        <h2 id="delete-title" className="font-display text-xl text-danger-strong">
          Удалить аккаунт и все данные
        </h2>
        <p className="mt-2 font-medium text-ink">
          Будут удалены навсегда: аккаунт, все карточки, контакты, медицинские метки,
          журнал открытий и привязка Telegram. Все QR-коды перестанут работать.
        </p>
        <div className="mt-5">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}
