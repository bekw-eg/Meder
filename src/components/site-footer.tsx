import Link from "next/link";
import { getDict } from "@/lib/i18n/server";
import { Brand } from "./brand";
import { Container } from "./layout";

export async function SiteFooter({ showLogin = true }: { showLogin?: boolean } = {}) {
  const { dict } = await getDict();
  const t = dict.landing;
  return (
    <footer className="site-footer">
      <Container className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <Brand />
          <p className="mt-1 text-sm text-muted">{t.footer}</p>
        </div>
        <nav aria-label={dict.common.footer}>
          {showLogin && <Link href="/login?mode=signup">{t.create}</Link>}
          <Link href="/demo">{t.demoButton}</Link>
          <Link href="/privacy">{t.privacyLink}</Link>
          {showLogin && <Link href="/login">{dict.common.login}</Link>}
        </nav>
      </Container>
    </footer>
  );
}
