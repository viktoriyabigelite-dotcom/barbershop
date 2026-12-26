"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigation, site } from "@/config/site";
import { MobileMenu } from "./MobileMenu";

export function Header() {
  const path = usePathname();
  return (
    <header className="gutter site-header fixed inset-x-0 top-0 z-40 flex items-center justify-between bg-ink/95 py-2.5">
      <Link href="/" className="py-2 text-xl font-black tracking-tight" aria-label={`${site.name}, на главную`}>
        {site.name}
      </Link>
      <nav aria-label="Разделы" className="hidden gap-8 md:flex">
        {navigation.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={path === link.href ? "page" : undefined}
            className={`py-3 transition-colors hover:text-bone ${path.startsWith(link.href) ? "text-bone" : "text-steel"}`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-1">
        <MobileMenu links={navigation} />
        <Link href="/booking" className={`btn btn-small ${path === "/booking" ? "max-md:hidden md:invisible" : ""}`}>
          Записаться
        </Link>
      </div>
    </header>
  );
}
