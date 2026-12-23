"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { timeLeft } from "@/lib/family";
import { checkMembership } from "./actions";
import { useFamilyCommand } from "./use-family-command";

export function LiveAccess({ id, revision, version, remaining, editing, children }: {
  id: string; revision: string; version: string; remaining: number | null; editing?: boolean; children: ReactNode;
}) {
  const router = useRouter();
  const t = useOwnerTranslator();
  const [left, setLeft] = useState(remaining);
  const [closed, setClosed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [changed, setChanged] = useState(false);
  const { pending, send, error } = useFamilyCommand();

  useEffect(() => {
    let disposed = false;
    let checking = false;
    let checkStarted = 0;
    let until = remaining === null ? Infinity : performance.now() + remaining;
    let lastOk = performance.now();
    function close() {
      disposed = true;
      setClosed(true);
    }
    async function check() {
      if (checking || disposed || document.hidden) return;
      checking = true;
      const started = performance.now();
      checkStarted = started;
      try {
        const access = await checkMembership(id);
        if (disposed) return;
        if (!access || access.revision !== revision) {
          close();
          router.refresh();
          return;
        }
        lastOk = started;
        setOffline(false);
        if (access.remaining !== null) until = started + access.remaining;
        if (access.version !== version) {
          if (editing) setChanged(true);
          else router.refresh();
        }
      } catch {
        // One failed request is not a revocation. tick() hides the data if this continues.
      } finally {
        checking = false;
      }
    }
    function tick() {
      if (disposed) return;
      const now = performance.now();
      if (now >= until) return close();
      // Hide rather than unmount, so unsaved edits return with the connection.
      if (!document.hidden && (checking ? now - checkStarted > 20000 : now - lastOk > 35000)) setOffline(true);
      if (Number.isFinite(until)) setLeft(until - now);
    }
    const seconds = setInterval(tick, 1000);
    const poll = setInterval(check, 12000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    void check();
    return () => {
      disposed = true;
      clearInterval(seconds);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
    };
  }, [id, revision, version, remaining, editing, router]);

  if (closed) return <div className="space-y-4">
    <Alert>{t("Доступ завершён или не удалось его подтвердить.")}</Alert>
    <ButtonLink href="/dashboard">{t("В кабинет")}</ButtonLink>
  </div>;
  return <>
    {left !== null && <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-peach px-4 py-3 font-bold">
      <span className="flex items-center gap-2"><Icon name="clock" />{t("До конца смены")}</span>
      <span role="timer" className="text-xl tabular-nums">{timeLeft(left)}</span>
    </div>}
    {offline && <Alert>{t("Нет связи. Данные появятся, когда мы снова подтвердим доступ.")}</Alert>}
    <div hidden={offline} className="space-y-5">
    {changed && <Alert>{t("Карточку уже изменили. Обновите страницу, чтобы увидеть актуальные данные, и внесите правки ещё раз.")}</Alert>}
    {children}
    {!editing && <div className="border-t border-rule pt-3">
      <Button variant="ghost" disabled={pending} onClick={() => {
        if (window.confirm(t("Выйти из семьи? Для возврата понадобится новое приглашение."))) send({ action: "leave", id, revision });
      }}>{t("Выйти из семьи")}</Button>
      {error && <Alert>{t(error)}</Alert>}
    </div>}
    </div>
  </>;
}
