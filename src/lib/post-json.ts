/** На слабой сети запрос может висеть минутами: через 20 секунд предлагаем повторить или позвонить. */
const TIMEOUT_MS = 20_000;

/** POST с JSON из браузера. Бросает ошибку при обрыве связи и по таймауту. */
export async function postJson<T extends object>(url: string, body: unknown): Promise<{ ok: boolean; data: Partial<T> }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal,
    });
    const data = (await res.json().catch((error: unknown) => {
      // Обрыв посреди ответа — это ошибка связи, а не пустой ответ сервера.
      if (controller.signal.aborted) throw error;
      return {};
    })) as Partial<T>;
    return { ok: res.ok, data };
  } finally {
    window.clearTimeout(timer);
  }
}
