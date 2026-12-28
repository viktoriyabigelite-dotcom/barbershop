"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const SECTIONS = [
  { href: "/admin", label: "Журнал" },
  { href: "/admin/barbers", label: "Мастера" },
  { href: "/admin/services", label: "Услуги" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Разделы админ-панели" className="gutter flex gap-6 overflow-x-auto border-b border-graphite">
      {SECTIONS.map(({ href, label }) => {
        const active = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`border-b-2 py-3 ${active ? "border-tonic" : "border-transparent text-steel hover:text-bone"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
