"use client";

import { useEffect, useRef, type RefObject } from "react";

function snapshot(form: HTMLFormElement) {
  return JSON.stringify(Array.from(new FormData(form), ([name, value]) => [
    name,
    typeof value === "string" ? value : value.name ? [value.name, value.size, value.lastModified] : "",
  ]));
}

type HistoryNavigationEvent = Event & {
  navigationType: string;
  destination: { url: string };
};

export function useUnsavedChanges(formRef: RefObject<HTMLFormElement | null>, message: string) {
  const original = useRef<string | null>(null);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    original.current ??= snapshot(form);
    let leaving = false;

    function hasChanges() {
      return !leaving && snapshot(form!) !== original.current;
    }
    function confirmLeave() {
      if (!hasChanges()) return true;
      if (!window.confirm(message)) return false;
      leaving = true;
      return true;
    }
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!hasChanges()) return;
      event.preventDefault();
      event.returnValue = "";
    }
    function linkClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const target = new URL(link.href);
      if (!["http:", "https:"].includes(target.protocol)) return;
      if (target.origin === location.origin && target.pathname === location.pathname && target.search === location.search) return;
      if (!confirmLeave()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function otherSubmit(event: SubmitEvent) {
      if (event.target === form || confirmLeave()) return;
      event.preventDefault();
      event.stopPropagation();
    }
    function navigate(event: Event) {
      const navigation = event as HistoryNavigationEvent;
      // Кнопки «Назад» и «Вперёд» внутри SPA. Сохранение через Server Action сюда не попадает.
      if (navigation.navigationType !== "traverse" || !event.cancelable) return;
      const target = new URL(navigation.destination.url);
      if (target.pathname === location.pathname && target.search === location.search) return;
      if (!confirmLeave()) event.preventDefault();
    }
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", linkClick, true);
    document.addEventListener("submit", otherSubmit, true);
    navigation?.addEventListener("navigate", navigate);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", linkClick, true);
      document.removeEventListener("submit", otherSubmit, true);
      navigation?.removeEventListener("navigate", navigate);
    };
  }, [formRef, message]);
}
