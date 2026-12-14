import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export function FormPart({ title, number, children }: {
  title: string; number: number; children: ReactNode;
}) {
  return (
    <details id={`card-part-${number}`} open={number === 1} className="form-part" data-part={number}>
      <summary data-testid={`card-section-${number}`}>
        <span aria-hidden>{number}</span>
        <strong className="font-display">{title}</strong>
        <Icon name="down" />
      </summary>
      {children}
    </details>
  );
}
