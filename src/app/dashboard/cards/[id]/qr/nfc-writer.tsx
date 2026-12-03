"use client";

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
  | { kind: "written" }
  | { kind: "confirmLock" }
  | { kind: "locked" }
  | { kind: "error"; message: string };

function errorMessage(err: unknown): string | null {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "AbortError") return null; // пользователь нажал «Отмена»
  if (name === "NotAllowedError") return "Нет разрешения на NFC. Разрешите доступ к NFC для сайта и включите NFC в настройках телефона.";
  if (name === "NotSupportedError") return "Телефон не нашёл NFC-адаптер или метка не поддерживается.";
  if (name === "NetworkError") return "Не удалось записать: метку убрали слишком рано. Поднесите и держите 2–3 секунды.";
  return "Не удалось записать метку. Попробуйте ещё раз или запишите ссылку приложением (см. ниже).";
}

/**
 * Запись ссылки карточки на NFC-метку прямо со страницы (Web NFC, Chrome на
 * Android). Блокировка от перезаписи — отдельный необратимый шаг.
 * Где Web NFC нет — инструкция и кнопка копирования ссылки.
 */
export function NfcWriter({ url }: { url: string }) {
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
      const message = errorMessage(err);
      setStep(message ? { kind: "error", message } : action === "lock" ? { kind: "written" } : { kind: "idle" });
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
              <Alert tone="info">
                Поднесите метку к задней стороне телефона и держите 2–3 секунды.
              </Alert>
              <Button type="button" variant="ghost" onClick={() => abortRef.current?.abort()}>
                Отмена
              </Button>
            </div>
          ) : null}

          {step.kind === "idle" || step.kind === "error" ? (
            <>
              {step.kind === "error" ? <Alert>{step.message}</Alert> : null}
              <Button type="button" onClick={() => void run("write")}>
                Записать на NFC-метку
              </Button>
            </>
          ) : null}

          {step.kind === "written" ? (
            <div role="status" className="space-y-3">
              <Alert tone="success">
                Готово: ссылка записана. Проверьте — поднесите метку к другому телефону, должна открыться карточка.
              </Alert>
              <div className="flex flex-wrap gap-2.5">
                <Button type="button" variant="secondary" onClick={() => void run("write")}>
                  Записать ещё одну
                </Button>
                <Button type="button" variant="dangerOutline" onClick={() => setStep({ kind: "confirmLock" })}>
                  Защитить от перезаписи…
                </Button>
              </div>
            </div>
          ) : null}

          {step.kind === "confirmLock" ? (
            <div role="group" aria-label="Подтверждение защиты метки" className="space-y-3 rounded-2xl border-[1.5px] border-danger/40 p-4">
              <p className="text-sm font-semibold text-ink">
                После защиты никто не сможет подменить ссылку на метке — но и вы тоже. Если вы перевыпустите
                код, эту метку придётся заменить новой. Отменить защиту нельзя.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Button type="button" variant="danger" onClick={() => void run("lock")}>
                  Да, защитить метку
                </Button>
                <Button type="button" variant="ghost" onClick={() => setStep({ kind: "written" })}>
                  Не сейчас
                </Button>
              </div>
            </div>
          ) : null}

          {step.kind === "locked" ? (
            <Alert tone="success">Метка защищена от перезаписи.</Alert>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-2xl border-[1.5px] border-rule bg-paper-2 p-4 text-sm font-medium text-ink-2">
        <p className="font-bold text-ink">
          {supported ? "Или запишите приложением" : "Как записать метку"}
        </p>
        <p className="mt-1.5">
          Прямо с сайта записать можно только в Chrome на Android. На iPhone и в других браузерах: скопируйте
          ссылку, установите бесплатное приложение для записи NFC (например, NFC Tools), выберите «Записать» →
          «URL» и поднесите метку. Подойдут метки NTAG213 или NTAG215.
        </p>
        <div className="mt-3">
          <Button type="button" variant="secondary" onClick={() => void copy()}>
            {copied ? "Ссылка скопирована" : "Скопировать ссылку"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function noopSubscribe(): () => void {
  return () => {};
}
