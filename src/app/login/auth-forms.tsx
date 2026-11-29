"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Alert, Button, Field, inputStyles } from "@/components/ui";
import { signIn, signUp, type AuthState } from "./actions";

type Mode = "signin" | "signup";

export function AuthForms({ next, linkError }: { next: string; linkError: "confirm" | "reset" | null }) {
  const [mode, setMode] = useState<Mode>("signin");

  return (
    <div>
      <div role="tablist" aria-label="Вход или регистрация" className="grid grid-cols-2 gap-3">
        {(
          [
            ["signin", "Войти"],
            ["signup", "Регистрация"],
          ] as const
        ).map(([value, label]) => {
          const active = mode === value;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              id={`tab-${value}`}
              aria-selected={active}
              aria-controls={`panel-${value}`}
              onClick={() => setMode(value)}
              className={`sticker-btn min-h-11 px-3 py-2 text-sm font-extrabold ${
                active ? "sticker-btn-lime" : "sticker-btn-secondary"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {linkError ? (
        <div className="mt-5">
          <Alert>
            Ссылка из письма устарела или уже использована.{" "}
            {linkError === "reset" ? (
              <Link href="/login/forgot" className="underline decoration-2 underline-offset-4">
                Запросить новую ссылку для пароля
              </Link>
            ) : (
              "Войдите или зарегистрируйтесь заново."
            )}
          </Alert>
        </div>
      ) : null}

      <div id={`panel-${mode}`} role="tabpanel" aria-labelledby={`tab-${mode}`} className="mt-6">
        {mode === "signin" ? <SignInForm next={next} /> : <SignUpForm />}
      </div>
    </div>
  );
}

function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Field id="signin-email" label="Email">
        <input id="signin-email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className={inputStyles} />
      </Field>
      <Field id="signin-password" label="Пароль">
        <input id="signin-password" name="password" type="password" autoComplete="current-password" required minLength={8} className={inputStyles} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Входим…" : "Войти"}
      </Button>
      <p className="pt-1 text-center">
        <Link
          href="/login/forgot"
          className="font-bold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
        >
          Забыли пароль?
        </Link>
      </p>
    </form>
  );
}

function SignUpForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  if (state.message) {
    return <Alert tone="success">{state.message}</Alert>;
  }
  return (
    <form action={action} className="space-y-4">
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Field id="signup-name" label="Как к вам обращаться" hint="Необязательно. Видите только вы.">
        <input id="signup-name" name="displayName" type="text" autoComplete="name" maxLength={80} className={inputStyles} />
      </Field>
      <Field id="signup-email" label="Email">
        <input id="signup-email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className={inputStyles} />
      </Field>
      <Field id="signup-password" label="Пароль" hint="Минимум 8 символов.">
        <input
          id="signup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          aria-describedby="signup-password-hint"
          className={inputStyles}
        />
      </Field>
      <p className="text-sm font-medium text-muted">
        Регистрируясь, вы соглашаетесь с{" "}
        <Link
          href="/privacy"
          className="font-bold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
        >
          политикой конфиденциальности
        </Link>
        .
      </p>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Создаём…" : "Создать аккаунт"}
      </Button>
    </form>
  );
}
