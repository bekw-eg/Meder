"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { FamilyCommand, FamilyIncident, RescueIncident, VisitorCommand } from "@/lib/rescue";
import type { RescueLabel } from "@/lib/rescue-text";

export type Visit = { code: string; scan: string | null; token: string | null; demo: boolean };
type Command = FamilyCommand | VisitorCommand;
type Row = RescueIncident & { person?: string };

export function messageKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
}

function preview(previous: Row | undefined, cmd: Command, asFamily: boolean): Row | undefined {
  const at = new Date().toISOString();
  if (cmd.action === "start") {
    return { id: "demo", started_at: at, expires_at: new Date(Date.now() + 1800000).toISOString(),
      acknowledged_at: null, leaving_at: null, closed_at: null, queued: false, geo: null,
      messages: [{ side: "visitor", text: cmd.text, at }] };
  }
  if (!previous || previous.closed_at || cmd.action === "read") return previous;
  if (cmd.action === "close") return { ...previous, closed_at: at };
  const row = { ...previous };
  if (asFamily) row.acknowledged_at ??= at;
  if (cmd.action === "leave") row.leaving_at = at;
  if (cmd.action === "reply") {
    row.messages = [...row.messages, { side: asFamily ? "family" : "visitor", text: cmd.text, at }];
  }
  return row;
}

function errorLabel(value: string, action: Command["action"]): RescueLabel {
  if (value === "limit") return action === "start" ? "busy" : "limit";
  if (["closed", "expired", "invalid", "wait", "scan", "unauthorized"].includes(value)) return value as RescueLabel;
  return action === "read" ? "unavailable" : "failed";
}

export function useRescueChannel(active: boolean, visit?: Visit) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [readError, setReadError] = useState<RescueLabel | null>(null);
  const [writeError, setWriteError] = useState<RescueLabel | null>(null);
  const current = useRef<AbortController | null>(null);
  const writing = useRef(false);
  const [expired, setExpired] = useState(false);

  async function run(cmd: Command, asFamily = !visit) {
    const read = cmd.action === "read";
    if (writing.current || (read && current.current)) return false;
    if (visit?.demo) {
      const item = preview(rows[0], cmd, asFamily);
      setRows(item ? [item] : []);
      setLoading(false);
      return true;
    }
    if (visit && (!visit.scan || !visit.token)) {
      setReadError("scan");
      setLoading(false);
      return false;
    }
    const controller = new AbortController();
    current.current?.abort();
    current.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 12000);
    if (!read) {
      writing.current = true;
      setSending(true);
      setWriteError(null);
    }
    try {
      const res = await fetch(visit ? `/c/${visit.code}/rescue` : "/api/rescue", {
        method: visit || !read ? "POST" : "GET",
        headers: { "Content-Type": "application/json" }, cache: "no-store", signal: controller.signal,
        body: visit ? JSON.stringify({ scan: visit.scan, token: visit.token, command: cmd })
          : read ? undefined : JSON.stringify(cmd),
      });
      const data = await res.json() as { incident?: RescueIncident; incidents?: FamilyIncident[]; error?: string };
      if (current.current !== controller) return false;
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) setRows([]);
        (read ? setReadError : setWriteError)(errorLabel(data.error ?? "", cmd.action));
        return false;
      }
      setReadError(null);
      if (visit) {
        if (read && rows.length && !data.incident) setExpired(true);
        if (data.incident && !rows.length) setWriteError(null);
        setRows(data.incident ? [data.incident] : []);
      } else if (read) {
        setRows(data.incidents ?? []);
      } else if (data.incident) {
        setRows(list => list.map(r => r.id === data.incident!.id ? { ...r, ...data.incident } : r));
      }
      return true;
    } catch {
      if (current.current === controller) (read ? setReadError : setWriteError)(read ? "unavailable" : "failed");
      return false;
    } finally {
      window.clearTimeout(timer);
      if (current.current === controller) {
        current.current = null;
        writing.current = false;
        setLoading(false);
        setSending(false);
      }
    }
  }

  const poll = useEffectEvent(() => {
    if (document.hidden) return;
    if (visit && rows[0] && Date.parse(rows[0].expires_at) <= Date.now()) {
      setRows([]);
      setExpired(true);
    } else if (!visit?.demo || loading) {
      void run({ action: "read" });
    }
  });
  // Minimise the dialog to see the card without losing incoming updates.
  const watching = active || Boolean(visit && rows.length);
  const delay = rows.length ? 5000 : 15000;
  useEffect(() => {
    if (!watching || expired) return;
    const first = window.setTimeout(poll, 0);
    const interval = window.setInterval(poll, delay);
    const refresh = () => poll();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [watching, expired, delay]);
  useEffect(() => () => { current.current?.abort(); }, []);
  return { rows, loading, sending, run, readError, writeError, expired };
}

export type Channel = ReturnType<typeof useRescueChannel>;
