import { Card } from "@/components/ui/surfaces";
import { getDict } from "@/lib/i18n/server";
import { TrackedCallLink } from "./tracked-call-link";

/** Экстренные номера Казахстана. Нажатие отмечается в открытии карточки (scanId). */
export async function EmergencyNumbers({ code, scanId = null, token = null }: {
  code?: string;
  scanId?: string | null;
  token?: string | null;
} = {}) {
  const { dict } = await getDict();
  const t = dict.emergency;

  return (
    <Card as="section" aria-labelledby="emergency" className="numbers">
      <h2 id="emergency" className="font-display text-lg text-ink">
        {t.title}
      </h2>
      <div className="mt-3.5 grid grid-cols-2 gap-3.5">
        <TrackedCallLink
          href="tel:103"
          code={code ?? ""}
          scanId={code ? scanId : null}
          token={token}
          target="103"
          className="flex min-h-20 flex-col items-center justify-center rounded-2xl border-[1.5px] border-line bg-paper p-3 text-center text-ink transition-colors hover:border-accent hover:bg-brand-soft"
        >
          <span className="font-display text-3xl font-bold">103</span>
          <span className="mt-0.5 text-sm font-semibold">{t.ambulance}</span>
        </TrackedCallLink>
        <TrackedCallLink
          href="tel:112"
          code={code ?? ""}
          scanId={code ? scanId : null}
          token={token}
          target="112"
          className="flex min-h-20 flex-col items-center justify-center rounded-2xl border-[1.5px] border-line bg-paper p-3 text-center text-ink transition-colors hover:bg-brand-soft"
        >
          <span className="font-display text-3xl font-bold">112</span>
          <span className="mt-0.5 text-sm font-semibold">{t.unified}</span>
        </TrackedCallLink>
      </div>
    </Card>
  );
}
