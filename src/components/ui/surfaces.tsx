import type { HTMLAttributes, ReactNode } from "react";

type Block = HTMLAttributes<HTMLElement>;

export function Card({ as: Tag = "div", variant = "plain", className = "", ...props }: Block & {
  as?: "div" | "aside" | "li" | "article" | "section";
  variant?: "plain" | "tinted" | "interactive" | "feature";
}) {
  return <Tag className={`panel panel-${variant} ${className}`} {...props} />;
}

export function Badge({ tone = "brand", className = "", ...props }: Block & {
  tone?: "brand" | "success" | "warning" | "neutral";
}) {
  return <span className={`sticker-badge badge-${tone} ${className}`} {...props} />;
}

export function EmptyState({ illustration, title, children, action }: {
  illustration: ReactNode; title: ReactNode; children?: ReactNode; action: ReactNode;
}) {
  return (
    <Card variant="tinted" className="empty-state">
      {illustration}
      <div>
        <p className="font-display text-xl">{title}</p>
        {children && <div className="mt-2 max-w-md text-ink-2">{children}</div>}
      </div>
      {action}
    </Card>
  );
}

export function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="skeleton">
      <span className="sr-only">{label}</span>
      <div aria-hidden className="h-9 w-2/5" />
      <div aria-hidden className="h-36" />
      <div aria-hidden className="h-6 w-1/3" />
      <div aria-hidden className="h-48" />
    </div>
  );
}
