import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export function FormPart({ title, number, note, children }: {
  title: string; number: number; note: string; children: ReactNode;
}) {
  return (
    <details id={`card-part-${number}`} open={number === 1} className="form-part" data-part={number}>
      <summary data-testid={`card-section-${number}`}>
        <span aria-hidden>{number}</span>
        <div className="min-w-0">
          <strong className="block font-display">{title}</strong>
          <small className="block text-sm text-muted">{note}</small>
        </div>
        <Icon name="down" />
      </summary>
      {children}
    </details>
  );
}
