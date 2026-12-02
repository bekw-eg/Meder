"use client";

import { useRef, type ChangeEvent, type ClipboardEvent, type ComponentProps, type FocusEvent } from "react";
import { formatPastedPhone, formatPhoneInput } from "@/lib/phone";
import { inputStyles } from "./ui";

type PhoneInputProps = Omit<ComponentProps<"input">, "type" | "value" | "onChange"> & {
  value: string;
  onValueChange: (formatted: string) => void;
};

/** Позиция курсора сразу после N-й цифры в отформатированной строке. */
function cursorAfterDigitCount(formatted: string, digitCount: number): number {
  if (digitCount <= 0) {
    return formatted.startsWith("+") ? 1 : 0;
  }
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] >= "0" && formatted[i] <= "9") {
      seen++;
      if (seen === digitCount) return i + 1;
    }
  }
  return formatted.length;
}

export function PhoneInput({
  value,
  onValueChange,
  onFocus,
  onBlur,
  className = "",
  placeholder = "+7 (777) 000-00-00",
  ...props
}: PhoneInputProps) {
  const ref = useRef<HTMLInputElement>(null);

  function handleFocus(e: FocusEvent<HTMLInputElement>) {
    if (!value.trim()) {
      onValueChange("+7");
      requestAnimationFrame(() => {
        const el = ref.current;
        if (el) el.setSelectionRange(el.value.length, el.value.length);
      });
    }
    onFocus?.(e);
  }

  function handleBlur(e: FocusEvent<HTMLInputElement>) {
    const trimmed = value.trim();
    if (trimmed === "+" || trimmed === "+7") {
      onValueChange("");
    }
    onBlur?.(e);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const sel = e.target.selectionStart ?? raw.length;

    // Один Backspace на предзаполненном "+7" полностью очищает поле (для ввода +998 и т.п.).
    if (value === "+7" && (raw === "+" || raw === "")) {
      onValueChange("");
      return;
    }

    const digitsBeforeCursor = raw.slice(0, sel).replace(/\D/g, "").length;
    const formatted = formatPhoneInput(raw);
    onValueChange(formatted);

    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      // Если сработала автоподстановка 8 -> +7 или срез 78 -> +7, корректируем счётчик цифр
      const rawDigits = raw.replace(/\D/g, "").length;
      const formattedDigits = formatted.replace(/\D/g, "").length;
      const adjustedCount = Math.max(0, digitsBeforeCursor + (formattedDigits - rawDigits));
      const pos = cursorAfterDigitCount(formatted, adjustedCount);
      el.setSelectionRange(pos, pos);
    });
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (!text) return;
    e.preventDefault();
    const formatted = formatPastedPhone(text);
    onValueChange(formatted);
    requestAnimationFrame(() => {
      const el = ref.current;
      if (el) el.setSelectionRange(formatted.length, formatted.length);
    });
  }

  return (
    <input
      ref={ref}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder={placeholder}
      value={value}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={handleChange}
      onPaste={handlePaste}
      className={`${inputStyles} tabular-nums ${className}`}
      {...props}
    />
  );
}
