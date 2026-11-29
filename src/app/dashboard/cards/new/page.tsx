import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";
import { createCard } from "../actions";
import { CardForm, EMPTY_CARD } from "../card-form";

export const metadata: Metadata = { title: "Новая карточка" };

export default function NewCardPage() {
  return (
    <div>
      <ButtonLink href="/dashboard" variant="ghost" className="min-h-10 px-4 py-1.5 text-sm">
        ← Мои карточки
      </ButtonLink>
      <h1 className="font-display mt-5 text-2xl text-ink sm:text-3xl">Новая карточка</h1>
      <p className="mt-2 max-w-2xl text-base font-medium text-muted">
        Заполните только то, что поможет незнакомому человеку в первые минуты.
        Всё можно изменить позже.
      </p>
      <div className="mt-7">
        <CardForm action={createCard} initial={EMPTY_CARD} submitLabel="Создать карточку" />
      </div>
    </div>
  );
}
