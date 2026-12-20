"use client";

import { Alert, Button } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { permissions, roleTitles } from "@/lib/family";
import type { familyInbox } from "@/lib/family-server";
import { formatAstana } from "@/lib/time";
import { useFamilyCommand } from "./use-family-command";

type Invite = Awaited<ReturnType<typeof familyInbox>>["invites"][number];

export function Invitation({ invite }: { invite: Invite }) {
  const t = useOwnerTranslator();
  const { pending, error, send } = useFamilyCommand();
  const { id, revision, inviter, role, hours, deadline } = invite;
  return <article className="min-w-0 space-y-3 rounded-3xl bg-lilac p-5">
    <h3 className="flex items-center gap-2 font-bold"><Icon name="mail" />{t("Приглашение в семью")}</h3>
    <p className="wrap-anywhere">{t("Отправитель · {0}", inviter ?? "")}</p>
    <p><strong>{t(roleTitles[role])}</strong> · {t(permissions[role])}</p>
    {hours && <p className="text-sm font-bold">{t("После принятия доступ откроется на {0} ч.", hours)}</p>}
    {deadline && <p className="text-sm">{t("Примите до {0} (Астана).", formatAstana(deadline))}</p>}
    {error && <Alert>{t(error)}</Alert>}
    <div className="flex flex-wrap gap-2">
      <Button disabled={pending} onClick={() => send({ action: "accept", id, revision })}>{t("Принять")}</Button>
      <Button disabled={pending} variant="secondary" onClick={() => send({ action: "decline", id, revision })}>{t("Отклонить")}</Button>
    </div>
  </article>;
}
