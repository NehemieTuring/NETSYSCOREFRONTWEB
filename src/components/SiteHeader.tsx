"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/lib/useSession";

const PUBLIC_LINKS = [
  { href: "/aide", label: "Aide" },
  { href: "/urgence", label: "Urgence" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const me = useSession();
  const homeHref = me ? "/espace" : "/";

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href={homeHref} className="brand">
          NETSYSCORE
        </Link>
        <nav className="nav" aria-label="Navigation principale">
          {PUBLIC_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
          {me ? (
            <Link href="/espace" aria-current={pathname === "/espace" ? "page" : undefined}>
              Mon espace
            </Link>
          ) : (
            <Link href="/connexion" aria-current={pathname === "/connexion" ? "page" : undefined}>
              Connexion
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
