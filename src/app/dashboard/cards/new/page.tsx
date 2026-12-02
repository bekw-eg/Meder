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
      <div className="mt-6">
        <CardForm action={createCard} initial={EMPTY_CARD} submitLabel="Создать карточку" />
      </div>
    </div>
  );
}
