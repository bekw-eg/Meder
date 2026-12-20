"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert, Button, ButtonLink, inputStyles } from "@/components/ui";
import { Icon } from "@/components/ui/icon";
import { carrierName, type CarrierOperation } from "@/lib/carriers";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { manageCarrier } from "./actions";

type Carrier = {
  id: string; kind: string; label: string | null; enabled: boolean;
  updatedAt: string; last: string; lost: string;
};
type Editor = { op: CarrierOperation; item?: Carrier };

const done: Record<CarrierOperation, string> = {
  create: "Код создан. Откройте QR и NFC, чтобы напечатать наклейку или записать метку.",
  enable: "Код снова включён.",
  disable: "Носитель отключён. Остальные коды не изменились.",
  reissue: "Новый код готов. Замените наклейку или перезапишите метку.",
  delete: "Носитель удалён. Старый код больше не работает.",
  rename: "Название изменено. Код остался прежним.",
};
const errors = {
  duplicate: "Такое название уже есть. Укажите другое.",
  stale: "Носитель уже изменён. Проверьте актуальные данные и повторите действие.",
  invalid: "Введите название от 1 до 40 символов.",
  failed: "Не удалось сохранить изменения. Повторите попытку.",
};
const buttons: Record<CarrierOperation, string> = {
  create: "Создать код", rename: "Сохранить название", disable: "Да, отключить",
  enable: "Включить носитель", reissue: "Да, заменить код", delete: "Да, удалить носитель",
};
const warnings = {
  disable: "Все копии этого кода перестанут открывать карточку, пока вы его не включите. Связь в Meder Rescue по этому коду завершится.",
  enable: "Все старые копии снова будут действовать. Если вещь не вернулась, лучше замените код.",
  reissue: "Старые копии перестанут работать навсегда. Новый код будет включён. Обновите наклейки и NFC-метки на этой вещи.",
  delete: "Код перестанет работать навсегда. Записи о прошлых открытиях останутся в журнале.",
};

export function CarrierManager({ card, active, items }: { card: string; active: boolean; items: Carrier[] }) {
  const t = useOwnerTranslator();
  const router = useRouter();
  const [busy, transition] = useTransition();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [name, setName] = useState("");
  const [notice, setNotice] = useState<{ id?: string; message: string; error?: boolean } | null>(null);
  const qr = `/dashboard/cards/${card}/qr`;
  const suggestions = [t("Рюкзак"), t("Куртка"), t("Брелок")];

  function edit(op: CarrierOperation, item?: Carrier) {
    setNotice(null);
    setName(item?.label ?? "");
    setEditor({ op, item });
  }

  function submit() {
    if (!editor || busy) return;
    const { op, item } = editor;
    transition(async () => {
      try {
        const result = await manageCarrier({
          card, op, id: item?.id, updatedAt: item?.updatedAt,
          label: op === "create" || op === "rename" ? name : undefined,
        });
        if (result.error) {
          const stale = result.error === "stale";
          if (stale) setEditor(null);
          setNotice({ id: stale ? undefined : item?.id, message: errors[result.error], error: true });
          return;
        }
        setEditor(null);
        setNotice({ id: op === "delete" ? undefined : result.id, message: done[op] });
        requestAnimationFrame(() => document.getElementById(op === "delete" ? "id-actions" : result.id)
          ?.scrollIntoView({ block: "nearest" }));
      } catch {
        setNotice({ id: item?.id, message: errors.failed, error: true });
      }
    });
  }

  function panel({ op, item }: Editor) {
    const creating = op === "create";
    const naming = creating || op === "rename";
    return (
      <form className="space-y-3 rounded-control bg-paper p-4" onSubmit={e => { e.preventDefault(); submit(); }}>
        {naming ? <>
          <label className="block font-semibold">
            {t("Название вещи")}
            <input autoFocus required maxLength={40} value={name} disabled={busy}
              placeholder={t("Например, синий рюкзак")} className={inputStyles + " mt-1.5"}
              onChange={e => { setName(e.target.value); setNotice(null); }} />
          </label>
          {creating && <div className="flex flex-wrap gap-2">
            {suggestions.map(label => <Button type="button" key={label} variant="secondary" className="px-3 py-1 text-sm"
              disabled={busy} onClick={() => { setName(label); setNotice(null); }}>{label}</Button>)}
          </div>}
          <p className="text-sm text-muted">{t("Название видно только в кабинете. Не указывайте адрес или телефон.")}</p>
        </> : <>
          <p className="font-bold">{item && carrierName(item.kind, item.label, t)}</p>
          <p className="text-sm">{t(warnings[op])}</p>
        </>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant={naming || op === "enable" ? "primary" : "danger"}
            disabled={busy || (naming && !name.trim())}>{busy ? t("Сохраняем…") : t(buttons[op])}</Button>
          <Button type="button" variant="ghost" disabled={busy}
            onClick={() => { setEditor(null); setNotice(null); }}>{t("Отмена")}</Button>
        </div>
      </form>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2" id="id-actions">
        <Button type="button" disabled={busy} onClick={() => edit("create")}>
          <Icon name="plus" />{t("Добавить носитель")}
        </Button>
        <Button type="button" variant="ghost" className="px-3" disabled={busy} aria-label={t("Обновить открытия")}
          title={t("Обновить открытия")} onClick={() => transition(() => router.refresh())}>
          <Icon name="refresh" />
          <span className="hidden sm:inline">{t("Обновить открытия")}</span>
        </Button>
      </div>
      {editor?.op === "create" && panel(editor)}
      {notice && !notice.id && <Alert tone={notice.error ? "error" : "success"}>{t(notice.message)}</Alert>}
      <ul className="space-y-3">
        {items.map(item => {
          const title = carrierName(item.kind, item.label, t);
          const main = item.kind === "main";
          const band = item.kind === "bracelet";
          const blocked = item.lost === "blocked";
          const working = active && item.enabled && !blocked;
          const link = main ? qr : qr + "?carrier=" + item.id;
          const icon = main ? "qr" : band ? "band" : title === t("Рюкзак") ? "bag" : title === t("Куртка") ? "jacket" : "tag";
          return (
            <li key={item.id} id={item.id} aria-label={title} className="sticker-card space-y-3.5 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${main ? "bg-sky" : band ? "bg-lilac" : "bg-brand-soft"}`}>
                  <Icon name={icon} className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl [overflow-wrap:anywhere]">{title}</h2>
                  <span className={`text-sm font-semibold ${working && item.lost === "ok" ? "text-success" : "text-danger-strong"}`}>
                    {!active ? t("Карточка отключена") : !item.enabled ? t("Носитель отключён")
                      : blocked ? t("Браслет заблокирован") : item.lost === "pending" ? t("Браслет потерян") : t("Код активен")}
                  </span>
                </div>
              </div>
              <p className="text-sm text-muted">{item.last}</p>
              {notice?.id === item.id && <Alert tone={notice.error ? "error" : "success"}>{t(notice.message)}</Alert>}
              {editor?.item?.id === item.id ? panel(editor) : <>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href={link} variant="secondary" className="grow px-3 text-sm">
                    <Icon name="qr" />{main ? t("QR и печать") : t("QR и NFC")}
                  </ButtonLink>
                  <Button type="button" disabled={busy} variant={item.enabled ? "dangerOutline" : "primary"}
                    className="grow px-3 text-sm" onClick={() => edit(item.enabled ? "disable" : "enable", item)}>
                    {item.enabled ? t("Отключить") : t("Включить")}
                  </Button>
                </div>
                {main || band ? (
                  <ButtonLink href={qr + (main ? "#manage-title" : "#nfc-title")} variant="ghost" className="px-0 py-1 text-sm">
                    {main ? t("Заменить основной QR") : t("Потеря и замена браслета")}
                  </ButtonLink>
                ) : (
                  <details>
                    <summary className="flex items-center gap-2 font-semibold text-accent-deep">
                      {t("Другие действия")} <Icon name="down" className="size-4" />
                    </summary>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" disabled={busy} variant="secondary" onClick={() => edit("rename", item)}>{t("Переименовать")}</Button>
                      <Button type="button" disabled={busy} variant="secondary" onClick={() => edit("reissue", item)}>{t("Заменить код")}</Button>
                      <Button type="button" disabled={busy} variant="dangerOutline" onClick={() => edit("delete", item)}>{t("Удалить носитель")}</Button>
                    </div>
                  </details>
                )}
              </>}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted">{t("Для проверки откройте код с другого телефона без входа в кабинет и обновите открытия. Предпросмотр владельца в журнал не попадает.")}</p>
    </>
  );
}
