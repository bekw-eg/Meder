"use client";

import { useOwnerLocale } from "@/lib/i18n/owner-locale";
import { rescueText } from "@/lib/rescue-text";
import { rescueStage } from "@/lib/rescue";
import { formatAstana } from "@/lib/time";
import { Alert } from "../ui";
import { Icon } from "../ui/icon";
import { useRescueChannel } from "./channel";
import { Connection, Conversation } from "./conversation";

export function RescueInbox({ target }: { target?: string }) {
  const locale = useOwnerLocale();
  const t = rescueText(locale);
  const channel = useRescueChannel(true);
  const incidents = [...channel.rows].sort((a, b) =>
    Number(b.id === target) - Number(a.id === target) || Number(!!a.closed_at) - Number(!!b.closed_at));
  return (
    <section id="rescue" aria-labelledby="rescue-title" className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="rescue-title" className="font-display flex items-center gap-2 text-xl">
          <Icon name="chat" /> Meder Rescue
        </h2>
        {!channel.loading && !channel.readError &&
          <p className="text-sm text-muted" role="status">{t(incidents.length ? "inbox" : "inactive")}</p>}
      </div>
      <Connection channel={channel} locale={locale} />
      {channel.writeError && <Alert>{t(channel.writeError)}</Alert>}
      {incidents.map((row, index) => (
        <details key={row.id} open={index === 0 && (!row.closed_at || row.id === target)}
          className="sticker-card p-4 sm:p-5">
          <summary className="flex cursor-pointer items-center justify-between gap-2">
            <span className="min-w-0">
              <strong className="font-display text-lg">{row.person}</strong>
              <span className="ml-2 text-sm text-muted">{formatAstana(row.started_at)} (UTC+5)</span>
              <span className="rescue-summary block font-semibold text-accent-deep">{t(rescueStage(row))}</span>
            </span>
            <Icon name="down" />
          </summary>
          <div className="mt-4 max-w-2xl">
            <Conversation locale={locale} row={row} family channel={channel} />
          </div>
        </details>
      ))}
    </section>
  );
}
