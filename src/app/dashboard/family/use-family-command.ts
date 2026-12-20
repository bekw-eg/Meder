"use client";

import { useState, useTransition } from "react";
import { familyAction, type FamilyCommand } from "./actions";

export function useFamilyCommand() {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  function send(input: FamilyCommand, done?: () => void) {
    setError("");
    start(async () => {
      const result = await familyAction(input);
      if (result.error) setError(result.error);
      else done?.();
    });
  }
  return { pending, send, error };
}
