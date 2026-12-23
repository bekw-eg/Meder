import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

/** Строка раздела карточки: понятное название, название модуля мельче и состояние. */
export function CardRow({ href, icon, title, module, tone = "bg-brand-soft hover:bg-accent-2", className = "", children }: {
  href: string; icon: Parameters<typeof Icon>[0]["name"]; title: string; module: string;
  tone?: string; className?: string; children: ReactNode;
}) {
  return (
    <Link href={href} className={`group flex items-center gap-3 rounded-control p-3 text-ink ${tone} ${className}`}>
      <Icon name={icon} className="size-5 shrink-0 text-accent-deep" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <strong>{title}</strong><span className="text-xs text-muted">{module}</span>
        </span>
        <span className="block text-sm group-hover:underline">{children}</span>
      </span>
      <Icon name="right" className="size-4 shrink-0" />
    </Link>
  );
}
