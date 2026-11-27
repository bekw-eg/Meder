import type { Metadata } from "next";
import Link from "next/link";
import { createCard } from "../actions";
import { CardForm, EMPTY_CARD } from "../card-form";

export const metadata: Metadata = { title: "Новая карточка" };

export default function NewCardPage() {
  return (
    <div>
      <Link href="/dashboard" className="font-semibold text-brand-strong underline-offset-4 hover:underline">
        ← Мои карточки
      </Link>
      <h1 className="mt-4 text-2xl font-bold">Новая карточка</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Заполните только то, что поможет незнакомому человеку в первые минуты.
        Всё можно изменить позже.
      </p>
      <div className="mt-8">
        <CardForm action={createCard} initial={EMPTY_CARD} submitLabel="Создать карточку" />
      </div>
    </div>
  );
}
