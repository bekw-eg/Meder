import Link from "next/link";
import { getDict } from "@/lib/i18n/server";
import { LanguageSwitcher } from "./language-switcher";
import { Brand } from "./brand";
import { Container } from "./layout";

export async function SiteHeader({ action, showLanguage = true }: {
  action?: { href: string; label: string } | null;
  showLanguage?: boolean;
}) {
  const { dict } = await getDict();
  const link = action === undefined ? { href: "/login", label: dict.common.login } : action;
  return (
    <header className="site-bar">
      <Container className="bar-inner">
        <Brand />
        {showLanguage && <LanguageSwitcher />}
        {link && <Link href={link.href} className="bar-link">{link.label}</Link>}
      </Container>
    </header>
  );
}
