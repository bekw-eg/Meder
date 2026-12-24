import { PageHeader, Stack } from "@/components/layout";
import { Card } from "@/components/ui/surfaces";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getOwnerTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { DeleteAccountForm } from "./delete-account-form";
import { EmailForm, NameForm, PasswordForm } from "./profile-forms";
import { Icon } from "@/components/ui/icon";
import { Alert } from "@/components/ui";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("Аккаунт") };
}

function AccountSetting({ title, icon, children }: { title: string; icon: "lock" | "mail"; children: ReactNode }) {
  return (
    <details className="group border-t border-rule">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 font-bold [&::-webkit-details-marker]:hidden">
        <Icon name={icon} className="size-5 text-accent-deep" />
        <span className="flex-1">{title}</span>
        <Icon name="down" className="size-4 transition-[rotate] duration-(--dur-micro) ease-(--ease-out) group-open:rotate-180" />
      </summary>
      <div className="max-w-lg pb-5 pt-1">{children}</div>
    </details>
  );
}

export default async function AccountPage({ searchParams }: PageProps<"/dashboard/account">) {
  const [t, { supabase, user }, { emailChange }] = await Promise.all([
    getOwnerTranslator(), requireUser(), searchParams,
  ]);
  const { data: profile, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  if (error) throw error;
  const name = profile?.display_name ?? "";
  const initials = name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] ?? "").join("").toUpperCase()
    || user.email?.slice(0, 1).toUpperCase() || "M";

  return (
    <Stack className="owner-settings">
      <PageHeader title={t("Аккаунт")} />
      <Card as="section" aria-labelledby="profile-title">
        <div className="flex min-w-0 items-center gap-4 rounded-2xl bg-brand-soft p-4 sm:p-5">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-accent font-display text-base font-bold text-white">{initials}</span>
          <div className="min-w-0">
            <h2 id="profile-title" className="break-words font-display text-lg">{name || t("Личные данные")}</h2>
            <p className="break-words text-sm text-muted">{user.email}</p>
          </div>
        </div>
        <div className="mt-5 max-w-lg">
          <NameForm name={name} />
        </div>
        <p className="mt-5 border-t border-rule pt-4 text-sm font-medium text-muted">{t("Какие данные мы храним и кто их видит — в")}{" "}
          <Link
            href="/privacy"
            className="font-extrabold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
          >{t("политике конфиденциальности")}</Link>
          .
        </p>
      </Card>

      <Card as="section" aria-labelledby="security-title">
        <h2 id="security-title" className="mb-4 font-display text-xl">{t("Вход и безопасность")}</h2>
        {emailChange === "updated" ? <div className="mb-4"><Alert tone="success">{t("Почта изменена.")}</Alert></div> : null}
        {emailChange === "pending" && user.new_email ? <div className="mb-4"><Alert tone="info">{t("Одна ссылка подтверждена. Откройте письмо на другом адресе.")}</Alert></div> : null}
        {emailChange === "error" ? <div className="mb-4"><Alert>{t("Не удалось подтвердить смену почты. Откройте ссылку в исходном браузере или отправьте новый запрос.")}</Alert></div> : null}
        {user.new_email ? (
          <p className="mb-4 break-words text-sm text-muted">
            {t("Ожидает подтверждения: {0}", user.new_email)}
          </p>
        ) : null}
        <AccountSetting title={t("Изменить почту")} icon="mail"><EmailForm /></AccountSetting>
        <AccountSetting title={t("Сменить пароль")} icon="lock"><PasswordForm /></AccountSetting>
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
