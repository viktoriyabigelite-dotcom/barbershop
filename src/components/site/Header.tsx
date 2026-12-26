import Link from "next/link";
import { site } from "@/config/site";
import { MobileMenu } from "./MobileMenu";

const links = [
  { href: "#services", label: "Услуги" },
  { href: "#barbers", label: "Мастера" },
  { href: "#reviews", label: "Отзывы" },
  { href: "#contacts", label: "Контакты" },
];

export function Header() {
  return (
    <header className="gutter fixed inset-x-0 top-0 z-40 flex items-center justify-between bg-ink/95 py-2.5">
      <Link href="/" className="py-2 text-xl font-black tracking-tight" aria-label={`${site.name}, на главную`}>
        {site.name}
      </Link>
      <nav aria-label="Разделы" className="hidden gap-8 md:flex">
        {links.map((link) => (
          <a key={link.href} href={link.href} className="py-3 text-steel transition-colors hover:text-bone">
            {link.label}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-1">
        <MobileMenu links={links} />
        <Link href={site.bookingHref} prefetch={false} className="btn btn-small">
          Записаться
        </Link>
      </div>
    </header>
  );
}
