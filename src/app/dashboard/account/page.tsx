import { PageHeader, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import type { Metadata } from "next";
import { getOwnerTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { DeleteAccountForm } from "./delete-account-form";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("Аккаунт") };
}

export default async function AccountPage() {
  const t = await getOwnerTranslator();
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();

  return (
    <Stack className="owner-settings">
      <Card as="section">
        <PageHeader title={t("Аккаунт")} />
        <dl className="mt-5 grid gap-3 sm:grid-cols-[11rem_1fr]">
          <dt className="font-extrabold text-ink">{t("Email")}</dt>
          <dd className="font-semibold text-ink-2">{user.email}</dd>
          <dt className="font-extrabold text-ink">{t("Имя")}</dt>
          <dd className="font-semibold text-ink-2">
            {profile?.display_name ?? <span className="text-muted">{t("не указано")}</span>}
          </dd>
        </dl>
        <p className="mt-5 text-sm font-medium text-muted">{t("Какие данные мы храним и кто их видит — в")}{" "}
          <Link
            href="/privacy"
            className="font-extrabold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
          >{t("политике конфиденциальности")}</Link>
          .
        </p>
      </Card>

      <section
        aria-labelledby="delete-title"
        className="rounded-2xl border-[1.5px] border-danger/40 bg-danger-soft p-5 sm:p-6"
      >
        <h2 id="delete-title" className="font-display text-xl text-danger-strong">{t("Удалить аккаунт и все данные")}</h2>
        <p className="mt-2 font-medium text-ink">{t("Будут удалены навсегда: аккаунт, все карточки, контакты, медицинские метки, журнал открытий и привязка Telegram. Все QR-коды перестанут работать.")}</p>
        <div className="mt-5">
          <DeleteAccountForm />
        </div>
      </section>
    </Stack>
  );
}
