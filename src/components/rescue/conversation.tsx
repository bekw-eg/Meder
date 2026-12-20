"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { rescueMap, rescueStage, type RescueIncident } from "@/lib/rescue";
import { rescueText } from "@/lib/rescue-text";
import { Alert, Button, inputStyles } from "../ui";
import { Icon } from "../ui/icon";
import { messageKey, type Channel } from "./channel";

function time(value: string) {
  return new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function Connection({ channel, locale }: { channel: Channel; locale: Locale }) {
  const t = rescueText(locale);
  if (channel.expired) return <Alert tone="info">{t("expired")}</Alert>;
  if (channel.loading) return <p role="status">{t("loading")}</p>;
  if (channel.readError) return <Alert>
    {t(channel.readError)}{" "}
    <button className="font-bold underline" type="button" onClick={() => channel.run({ action: "read" })}>{t("retry")}</button>
  </Alert>;
  return null;
}

export function Conversation({ row, family, channel, locale, demo = false }: {
  row: RescueIncident; family: boolean; channel: Channel; locale: Locale; demo?: boolean;
}) {
  const t = rescueText(locale);
  const [draft, setDraft] = useState("");
  const [confirm, setConfirm] = useState(false);
  const key = useRef("");
  const { sending, run } = channel;
  const ended = Boolean(row.closed_at);
  const self = family ? "family" : "visitor";
  const remaining = (family ? 20 : 5) - row.messages.filter(m => m.side === self).length;
  const stage = rescueStage(row);

  async function send() {
    if (!draft.trim() || sending) return;
    key.current ||= messageKey();
    if (await run({ action: "reply", text: draft.trim(), key: key.current, id: row.id }, family)) {
      key.current = "";
      setDraft("");
    }
  }

  return (
    <div className="space-y-3.5">
      <div className={`space-y-1 rounded-control p-3.5 ${ended ? "bg-paper-2" : "bg-brand-soft"}`} role="status">
        <p className="flex items-center gap-2 font-bold"><Icon name={ended ? "lock" : "check"} />{t(stage)}</p>
        {!ended && <div className="text-sm text-ink-2">
          {!row.acknowledged_at && !family && <p>{t("waiting")}</p>}
          {!row.acknowledged_at && !demo && <p>{t(row.queued ? "queued" : "noTelegram")}</p>}
          {row.acknowledged_at && row.leaving_at && <p>{t("acknowledged")} · {time(row.acknowledged_at)}</p>}
          <p>{t("until")} {time(row.expires_at)}</p>
        </div>}
      </div>
      {!family && !ended && !demo && <p className="text-sm font-medium text-muted">{t("hint")}</p>}
      {family && <p className="text-sm font-semibold text-danger-strong">{t("unverified")}</p>}
      {row.geo && <a href={rescueMap(row.geo)} target="_blank" rel="noopener noreferrer"
        className="flex min-h-12 items-center gap-2 font-bold text-accent-deep underline">
        <Icon name="pin" />{t("map")}{row.geo.accuracy != null && ` · ±${Math.ceil(row.geo.accuracy)} ${t("meters")}`}
      </a>}
      <ol className="space-y-2" aria-live="polite" aria-relevant="additions">
        {row.messages.map((m, i) => (
          <li key={i} className={`w-fit max-w-[94%] rounded-2xl px-4 py-2.5 ${m.side === self
            ? "ml-auto rounded-br-sm bg-accent-deep text-white" : "rounded-bl-sm bg-paper-2"}`}>
            <div className="mb-1 text-xs font-semibold">{t(m.side === self ? "you" : m.side)} · {time(m.at)}</div>
            <p dir="auto" className="font-medium [overflow-wrap:anywhere]">{m.text}</p>
          </li>
        ))}
      </ol>
      {!ended && <>
        {family && !row.leaving_at && <div className="flex flex-wrap gap-2">
          {!row.acknowledged_at && <Button className="grow" type="button" disabled={sending}
            onClick={() => run({ action: "ack", id: row.id }, true)}><Icon name="check" />{t("ack")}</Button>}
          <Button className="grow" type="button" variant={row.acknowledged_at ? "primary" : "secondary"}
            disabled={sending} onClick={() => run({ action: "leave", id: row.id }, true)}>{t("leave")}</Button>
        </div>}
        {remaining > 0 ? <form onSubmit={event => { event.preventDefault(); void send(); }} className="space-y-2">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{t("message")}</span>
            <textarea className={inputStyles} rows={2} maxLength={240} value={draft} disabled={sending}
              onChange={e => { setDraft(e.target.value); key.current = ""; }} />
          </label>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted">{draft.length} / 240</span>
            <Button type="submit" disabled={!draft.trim() || sending}><Icon name="send" />{t("send")}</Button>
          </div>
        </form> : <p className="text-sm">{t("limit")}</p>}
        {family && (confirm ? <div className="space-y-2 border-t border-rule pt-3">
          <p className="font-semibold">{t("confirm")}</p>
          <Button type="button" variant="danger" disabled={sending}
            onClick={() => run({ action: "close", id: row.id }, true)}>{t("end")}</Button>
          <Button type="button" variant="ghost" onClick={() => setConfirm(false)}>{t("cancel")}</Button>
        </div> : <Button type="button" variant="ghost" onClick={() => setConfirm(true)}>{t("end")}</Button>)}
      </>}
    </div>
  );
}
