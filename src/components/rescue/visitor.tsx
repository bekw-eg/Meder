"use client";

import { useId, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { rescueStage, type RescueGeo } from "@/lib/rescue";
import { rescueText } from "@/lib/rescue-text";
import { Alert, Button, inputStyles } from "../ui";
import { Icon } from "../ui/icon";
import { messageKey, useRescueChannel, type Visit } from "./channel";
import { Connection, Conversation } from "./conversation";

export function RescueVisitor({ locale, ...visit }: Visit & { locale: Locale }) {
  const t = rescueText(locale);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const title = useId();
  const [open, setOpen] = useState(false);
  const [family, setFamily] = useState(false);
  const channel = useRescueChannel(open, visit);
  const [text, setText] = useState("");
  const [geo, setGeo] = useState<RescueGeo>();
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);
  const key = useRef("");
  const locationRequest = useRef(0);
  const row = channel.rows[0];

  function locate() {
    const request = ++locationRequest.current;
    setDenied(false);
    setLocating(true);
    function fail() {
      if (request !== locationRequest.current) return;
      setLocating(false);
      setDenied(true);
    }
    if (!navigator.geolocation) return fail();
    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (request !== locationRequest.current) return;
        setGeo({ lat: coords.latitude, lng: coords.longitude,
          accuracy: coords.accuracy <= 100000 ? coords.accuracy : null });
        key.current = "";
        setLocating(false);
      }, fail, { timeout: 10000, maximumAge: 0, enableHighAccuracy: true });
    } catch { fail(); }
  }

  async function start() {
    key.current ||= messageKey();
    const ok = await channel.run({ action: "start", text: text.trim() || t("nearby"), key: key.current, geo });
    if (ok) {
      setText("");
      setGeo(undefined);
      dialog.current?.scrollTo(0, 0);
    }
  }

  return (
    <>
      <Button ref={opener} aria-haspopup="dialog" type="button" className="rescue-open" onClick={() => {
        setOpen(true);
        dialog.current?.showModal();
      }}>
        <Icon name="chat" className="size-6" />
        <span className="flex-1 text-left">
          <span className="block">{row ? "Meder Rescue" : t("nearby")}</span>
          <span className="mt-1 block text-sm font-medium">{row ? t(rescueStage(row)) : t("private")}</span>
        </span>
        <Icon name="right" />
      </Button>
      <dialog ref={dialog} aria-labelledby={title} className="rescue-dialog" onClose={() => {
        locationRequest.current++;
        setLocating(false);
        setOpen(false);
        opener.current?.focus();
      }}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-rule bg-white px-4 py-2">
          <h2 id={title} className="font-display text-xl">Meder Rescue</h2>
          <Button variant="ghost" className="px-2 text-sm" type="button" onClick={() => dialog.current?.close()}>
            {t("close")} <Icon name="close" />
          </Button>
        </div>
        <div className="space-y-4 p-4 sm:p-6">
          {visit.demo && <Alert tone="info">{t("demo")}</Alert>}
          <Connection channel={channel} locale={locale} />
          {row ? <>
            {visit.demo && !row.closed_at && <Button variant="secondary" className="w-full"
              onClick={() => setFamily(!family)}>{t(family ? "tryVisitor" : "tryFamily")}</Button>}
            <Conversation key={String(family)} channel={channel} locale={locale} row={row} family={family} demo={visit.demo} />
          </> : !channel.loading && !channel.readError && !channel.expired && (
            <form className="space-y-4" onSubmit={event => { event.preventDefault(); void start(); }}>
              <div>
                <h3 className="font-display text-xl">{t("title")}</h3>
                <p className="mt-1 text-muted">{t("intro")}</p>
              </div>
              <label className="block font-bold">
                {t("place")}
                <textarea className={inputStyles + " mt-1.5 font-normal"} rows={3} maxLength={240}
                  placeholder={t("example")} value={text} disabled={channel.sending}
                  onChange={e => { key.current = ""; setText(e.target.value); }} />
              </label>
              {!visit.demo && (geo ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-brand-soft px-3">
                <span className="font-semibold">{t("attached")}</span>
                <Button type="button" variant="ghost" disabled={channel.sending} onClick={() => {
                  key.current = ""; setGeo(undefined);
                }}>{t("remove")}</Button>
              </div> : <Button type="button" className="w-full" variant="secondary" disabled={locating || channel.sending}
                onClick={locate}><Icon name="pin" />{t(locating ? "locating" : "attach")}</Button>)}
              {denied && <Alert tone="info">{t("noGps")}</Alert>}
              <p className="text-sm text-muted">{t("privacy")}</p>
              <Button type="submit" className="w-full" disabled={channel.sending || locating || (!text.trim() && !geo)}>
                <Icon name="send" />{t(channel.sending ? "sending" : "submit")}
              </Button>
            </form>
          )}
          {channel.writeError && <Alert>{t(channel.writeError)}</Alert>}
        </div>
      </dialog>
    </>
  );
}
