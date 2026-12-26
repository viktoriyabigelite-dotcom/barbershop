import Link from "next/link";
import { navigation, site } from "@/config/site";

export function Footer() {
  return (
    <footer className="gutter flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-8 text-steel">
      <p>
        {site.name}, {site.city}, {site.address}
      </p>
      <nav aria-label="Разделы в подвале" className="flex flex-wrap gap-x-6">
        {navigation.map((link) => (
          <Link key={link.href} href={link.href} className="py-2 hover:text-bone">
            {link.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
