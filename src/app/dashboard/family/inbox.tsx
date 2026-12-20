import { ButtonLink } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { familyInbox } from "@/lib/family-server";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { roleTitles } from "@/lib/family";
import { formatAstana } from "@/lib/time";
import { Invitation } from "./invitation";

export async function FamilyInbox() {
  const [t, inbox] = await Promise.all([getOwnerTranslator(), familyInbox()]);
  if (!inbox.invites.length && !inbox.shared.length) return null;
  return <section aria-labelledby="family-inbox" className="family-inbox space-y-4">
    <h2 className="font-display text-2xl" id="family-inbox">Meder Family</h2>
    <div className="grid gap-4 md:grid-cols-2">
      {inbox.invites.map(invite => <Invitation key={invite.revision} invite={invite} />)}
      {inbox.shared.map(item => <article key={item.id} className="sticker-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-0">
          <h3 className="font-display text-xl wrap-anywhere">{item.cards.person_name}</h3>
          <p className="text-sm text-muted">{t(roleTitles[item.role])} · {t(item.role === "editor" ? "Можно редактировать" : "Только просмотр")}</p>
          {item.deadline && <p className="text-sm text-muted">{t("До {0} (Астана)", formatAstana(item.deadline))}</p>}
        </div>
        <ButtonLink prefetch={false} href={"/dashboard/family/" + item.id}>{t("Открыть памятку")} <Icon name="right" /></ButtonLink>
      </article>)}
    </div>
  </section>;
}
