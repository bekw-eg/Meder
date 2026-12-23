"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Обновляет данные страницы, когда человек вернулся из другой вкладки или приложения. */
export function useRefreshOnReturn(active: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    function refresh() {
      if (document.visibilityState === "visible") router.refresh();
    }
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [active, router]);
}
