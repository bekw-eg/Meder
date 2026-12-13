import type { HTMLAttributes, ReactNode } from "react";

type Block = HTMLAttributes<HTMLElement>;
type ContainerProps = Block & { as?: "div" | "main" | "section"; size?: "wide" | "content" | "read" | "small" };

export function Container({ as: Tag = "div", size = "wide", className = "", ...rest }: ContainerProps) {
  return <Tag className={`wrap wrap-${size} ${className}`} {...rest} />;
}

export function Section({ tone = "paper", className = "", ...props }: Block & {
  tone?: "paper" | "white" | "mint" | "dark";
}) {
  return <section className={`band band-${tone} ${tone === "dark" ? "surface-dark" : ""} ${className}`} {...props} />;
}

export function PageHeader({ title, description, actions, id, className = "" }: {
  title: ReactNode; description?: ReactNode; actions?: ReactNode; id?: string; className?: string;
}) {
  return (
    <div className={`page-heading ${className}`}>
      <div className="min-w-0">
        <h1 id={id} className="font-display">{title}</h1>
        {description && <p className="mt-2 max-w-prose text-ink-2">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Stack({ gap = "md", className = "", ...props }: Block & { gap?: "sm" | "md" | "lg" | "xl" }) {
  return <div className={`stack stack-${gap} ${className}`} {...props} />;
}

export function Grid({ as: Tag = "div", columns = 2, className = "", ...props }: Block & {
  as?: "ul" | "ol" | "div"; columns?: 2 | 3;
}) {
  return <Tag className={`tiles tiles-${columns} ${className}`} {...props} />;
}

export function StickyActionBar({ className = "", ...props }: Block) {
  return <div className={`sticky-actions no-print ${className}`} {...props} />;
}

export function BottomNav({ className = "", ...props }: Block) {
  return <nav className={`section-nav no-print ${className}`} {...props} />;
}
