"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Alert, Button } from "@/components/ui";

/** Web NFC (Chrome на Android). В типах TypeScript его нет — минимальное описание. */
interface NdefWriter {
  write(message: { records: { recordType: "url"; data: string }[] }, options?: { signal?: AbortSignal }): Promise<void>;
  makeReadOnly(options?: { signal?: AbortSignal }): Promise<void>;
}
type NdefWindow = Window & { NDEFReader?: new () => NdefWriter };

type Step =
  | { kind: "idle" }
  | { kind: "waiting"; action: "write" | "lock" }
  | { kind: "written"; lockError?: string }
  | { kind: "confirmLock" }
  | { kind: "locked" }
  | { kind: "error"; message: string };

function errorMessage(err: unknown, t: ReturnType<typeof useOwnerTranslator>): string | null {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "AbortError") return null; // пользователь нажал «Отмена»
  if (name === "NotAllowedError") return t("Нет разрешения на NFC. Разрешите доступ к NFC для сайта и включите NFC в настройках телефона.");
  if (name === "NotSupportedError") return t("Телефон не нашёл NFC-адаптер или метка не поддерживается.");
  if (name === "NetworkError") return t("Не удалось записать: метку убрали слишком рано. Поднесите и держите 2–3 секунды.");
  return t("Не удалось записать метку. Попробуйте ещё раз или запишите ссылку приложением (см. ниже).");
}

/**
 * Запись ссылки карточки на NFC-метку прямо со страницы (Web NFC, Chrome на
 * Android). Блокировка от перезаписи — отдельный необратимый шаг.
 * Где Web NFC нет — инструкция и кнопка копирования ссылки.
 */
export function NfcWriter({ url }: { url: string }) {
  const t = useOwnerTranslator();
  // На сервере — false; в браузере — есть ли Web NFC.
  const supported = useSyncExternalStore(noopSubscribe, () => "NDEFReader" in window, () => false);
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function run(action: "write" | "lock") {
    const Reader = (window as NdefWindow).NDEFReader;
    if (!Reader) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setStep({ kind: "waiting", action });
    try {
      const reader = new Reader();
      if (action === "write") {
        await reader.write({ records: [{ recordType: "url", data: url }] }, { signal: controller.signal });
        setStep({ kind: "written" });
      } else {
        await reader.makeReadOnly({ signal: controller.signal });
        setStep({ kind: "locked" });
      }
    } catch (err) {
      const message = errorMessage(err, t);
      // Ссылка уже на метке: сорванная защита не должна выглядеть как ошибка записи.
      if (action === "lock") {
        setStep({ kind: "written", lockError: message ? t("Метка не защищена. Поднесите её ещё раз и держите 2–3 секунды. Если не получается, метка может не поддерживать защиту.") : undefined });
      } else {
        setStep(message ? { kind: "error", message } : { kind: "idle" });
      }
    } finally {
      abortRef.current = null;
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="sticker-card break-all p-4 font-mono text-sm font-bold text-ink">{url}</p>

      {supported ? (
        <div className="space-y-3">
          {step.kind === "waiting" ? (
            <div role="status" className="space-y-3">
              <Alert tone="info">{step.action === "lock"
                ? t("Поднесите ту же метку и держите 2–3 секунды. Будет защищена та метка, которую вы поднесёте.")
                : t("Поднесите метку к задней стороне телефона и держите 2–3 секунды.")}</Alert>
              <Button type="button" variant="ghost" onClick={() => abortRef.current?.abort()}>{t("Отмена")}</Button>
            </div>
          ) : null}

          {step.kind === "idle" || step.kind === "error" ? (
            <>
              {step.kind === "error" ? <Alert>{step.message}</Alert> : null}
              <Button type="button" onClick={() => void run("write")}>{t("Записать на NFC-метку")}</Button>
            </>
          ) : null}

          {step.kind === "written" ? (
            <div role="status" className="space-y-3">
              {step.lockError ? <Alert>{step.lockError}</Alert> : <Alert tone="success">{t("Готово: ссылка записана. Проверьте — поднесите метку к другому телефону, должна открыться карточка.")}</Alert>}
              <div className="flex flex-wrap gap-2.5">
                <Button type="button" variant="secondary" onClick={() => void run("write")}>{t("Записать ещё одну")}</Button>
                <Button type="button" variant="dangerOutline" onClick={() => setStep({ kind: "confirmLock" })}>{t("Защитить от перезаписи…")}</Button>
              </div>
            </div>
          ) : null}

          {step.kind === "confirmLock" ? (
            <div role="group" aria-label={t("Подтверждение защиты метки")} className="space-y-3 rounded-2xl border-[1.5px] border-danger/40 p-4">
              <p className="text-sm font-semibold text-ink">{t("После защиты никто не сможет подменить ссылку на метке — но и вы тоже. Если вы перевыпустите код, эту метку придётся заменить новой. Отменить защиту нельзя.")}</p>
              <div className="flex flex-wrap gap-2.5">
                <Button type="button" variant="danger" onClick={() => void run("lock")}>{t("Да, защитить метку")}</Button>
                <Button type="button" variant="ghost" onClick={() => setStep({ kind: "written" })}>{t("Не сейчас")}</Button>
              </div>
            </div>
          ) : null}

          {step.kind === "locked" ? (
            <Alert tone="success">{t("Метка защищена от перезаписи.")}</Alert>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-2xl border-[1.5px] border-rule bg-paper-2 p-4 text-sm font-medium text-ink-2">
        <p className="font-bold text-ink">
          {supported ? t("Или запишите приложением") : t("Как записать метку")}
        </p>
        <p className="mt-1.5">{t("Прямо с сайта записать можно только в Chrome на Android. На iPhone и в других браузерах: скопируйте ссылку, установите бесплатное приложение для записи NFC (например, NFC Tools), выберите «Записать» → «URL» и поднесите метку. Подойдут метки NTAG213 или NTAG215.")}</p>
        <div className="mt-3">
          <Button type="button" variant="secondary" onClick={() => void copy()}>
            {copied ? t("Ссылка скопирована") : t("Скопировать ссылку")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function noopSubscribe(): () => void {
  return () => {};
}
