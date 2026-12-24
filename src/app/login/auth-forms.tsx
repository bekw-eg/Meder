"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import Link from "next/link";
import { useActionState, useRef, useState, type KeyboardEvent } from "react";
import { PasswordInput } from "@/components/password-input";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import Image from "next/image";
import { useFormStatus } from "react-dom";
import { signIn, signInWithGoogle, signUp, type AuthState } from "./actions";
import { ConfirmationNotice } from "./confirmation-notice";

type Mode = "signin" | "signup";

function GoogleButton() {
  const t = useOwnerTranslator();
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending}
      className="press-feedback flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-control border border-line bg-surface px-3 text-sm font-semibold text-ink transition-colors hover:bg-paper-2 focus-visible:border-accent disabled:opacity-60">
      <Image src="/google.png" alt="" width={20} height={20} unoptimized />
      {t("Продолжить с Google")}
    </button>
  );
}

export function AuthForms({
  next,
  linkError,
  initialMode = "signin",
}: {
  next: string;
  linkError: "confirm" | "reset" | "google" | null;
  initialMode?: Mode;
}) {
  const t = useOwnerTranslator();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [signinEmail, setSigninEmail] = useState<string>();
  const signinTabRef = useRef<HTMLButtonElement>(null);
  const signupTabRef = useRef<HTMLButtonElement>(null);

  function selectMode(nextMode: Mode, focusTab = false) {
    setMode(nextMode);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextMode === "signup") {
        url.searchParams.set("mode", "signup");
      } else {
        url.searchParams.delete("mode");
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    if (focusTab) {
      const target = nextMode === "signin" ? signinTabRef.current : signupTabRef.current;
      target?.focus();
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, current: Mode) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      selectMode(current === "signin" ? "signup" : "signin", true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectMode("signin", true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectMode("signup", true);
    }
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label={t("Вход или регистрация")}
        className="grid grid-cols-2 gap-1.5 rounded-full border-[1.5px] border-rule bg-paper-2 p-1"
      >
        {(
          [
            ["signin", t("Войти")],
            ["signup", t("Регистрация")],
          ] as const
        ).map(([value, label]) => {
          const active = mode === value;
          return (
            <button
              key={value}
              ref={value === "signin" ? signinTabRef : signupTabRef}
              type="button"
              role="tab"
              id={`tab-${value}`}
              aria-selected={active}
              aria-controls={`panel-${value}`}
              tabIndex={active ? 0 : -1}
              onClick={() => selectMode(value)}
              onKeyDown={(e) => handleTabKeyDown(e, value)}
              className={`press-feedback inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-3 py-2 text-sm font-bold ${
                active
                  ? "bg-accent text-accent-ink shadow-xs"
                  : "text-ink-2 hover:bg-surface/70 hover:text-ink"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {linkError === "google" ? (
        <div className="mt-5"><Alert>{t("Вход через Google не завершён. Попробуйте ещё раз.")}</Alert></div>
      ) : linkError ? (
        <div className="mt-5">
          <Alert>{t("Ссылка из письма устарела или уже использована.")}{" "}
            {linkError === "reset" ? (
              <Link href="/login/forgot" className="underline decoration-2 underline-offset-4">{t("Запросить новую ссылку для пароля")}</Link>
            ) : (
              t("Войдите или зарегистрируйтесь заново.")
            )}
          </Alert>
        </div>
      ) : null}

      <div id={`panel-${mode}`} role="tabpanel" aria-labelledby={`tab-${mode}`} className="mt-6">
        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next} />
          <GoogleButton />
        </form>
        <div className="my-4 flex items-center gap-3 text-sm text-ink-2">
          <span className="grow border-t border-rule" />{t("или")}<span className="grow border-t border-rule" />
        </div>
        {mode === "signin" ? (
          <SignInForm next={next} email={signinEmail} />
        ) : (
          <SignUpForm onSignIn={(email) => {
            setSigninEmail(email);
            selectMode("signin", true);
          }} />
        )}
      </div>
    </div>
  );
}

function SignInForm({ next, email }: { next: string; email?: string }) {
  const t = useOwnerTranslator();
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  const hasError = Boolean(state.error);

  return (
    <>
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {state.error ? <Alert id="signin-error">{t(state.error)}</Alert> : null}
      <Field id="signin-email" label={t("Email")}>
        <input
          id="signin-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email ?? email}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? "signin-error" : undefined}
          className={inputStyles}
        />
      </Field>
      <Field id="signin-password" label={t("Пароль")}>
        <PasswordInput
          id="signin-password"
          name="password"
          autoComplete="current-password"
          required
          minLength={8}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? "signin-error" : undefined}
        />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("Входим…") : t("Войти")}
      </Button>
      <p className="pt-1 text-center">
        <Link
          href="/login/forgot"
          className="inline-flex min-h-11 items-center font-bold text-ink underline decoration-accent/60 decoration-2 underline-offset-4 hover:text-accent"
        >{t("Забыли пароль?")}</Link>
      </p>
    </form>
    {/* Показываем при любом отказе: сам ответ не выдаёт, есть ли такой аккаунт. */}
    {state.unconfirmed && !pending ? (
      <section aria-labelledby="resend-title" className="mt-4 space-y-3 border-t border-rule pt-4">
        <h2 id="resend-title" className="font-bold">{t("Не подтвердили почту после регистрации?")}</h2>
        <ConfirmationNotice key={state.email} initial={{ email: state.email }} />
      </section>
    ) : null}
    </>
  );
}

function SignUpForm({ onSignIn }: { onSignIn: (email?: string) => void }) {
  const t = useOwnerTranslator();
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  const hasError = Boolean(state.error);
  const passwordHasError = hasError && !state.emailInUse;

  if (state.message) {
    return <ConfirmationNotice initial={state} />;
  }
  return (
    <form action={action} className="space-y-4">
      {state.error ? (
        <Alert id="signup-error">
          <p>{t(state.error)}</p>
          {state.emailInUse ? (
            <div className="flex flex-wrap items-center gap-x-4">
              <button
                type="button"
                onClick={() => onSignIn(state.email)}
                className="press-feedback inline-flex min-h-11 cursor-pointer items-center rounded-sm font-bold underline decoration-2 underline-offset-4"
              >
                {t("Войти")}
              </button>
              <Link
                href="/login/forgot"
                className="inline-flex min-h-11 items-center rounded-sm font-bold underline decoration-2 underline-offset-4"
              >
                {t("Забыли пароль?")}
              </Link>
            </div>
          ) : null}
        </Alert>
      ) : null}
      <Field id="signup-name" label={t("Как к вам обращаться")} hint={t("Необязательно. Видите только вы.")}>
        <input
          id="signup-name"
          name="displayName"
          type="text"
          autoComplete="name"
          maxLength={80}
          aria-describedby="signup-name-hint"
          className={inputStyles}
        />
      </Field>
      <Field id="signup-email" label={t("Email")}>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? "signup-error" : undefined}
          className={inputStyles}
        />
      </Field>
      <Field id="signup-password" label={t("Пароль")} hint={t("Минимум 8 символов.")}>
        <PasswordInput
          id="signup-password"
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          aria-invalid={passwordHasError ? true : undefined}
          aria-describedby={passwordHasError ? "signup-password-hint signup-error" : "signup-password-hint"}
        />
      </Field>
      <p className="text-sm font-medium text-muted">{t("Регистрируясь, вы соглашаетесь с")}{" "}
        <Link
          href="/privacy"
          className="font-bold text-ink underline decoration-accent/60 decoration-2 underline-offset-4 hover:text-accent"
        >{t("политикой конфиденциальности")}</Link>
        .
      </p>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("Создаём…") : t("Создать аккаунт")}
      </Button>
    </form>
  );
}
