"use client";

import { useRef } from "react";

type Props = { links: { href: string; label: string }[] };

export function MobileMenu({ links }: Props) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  return (
    <details
      ref={menu}
      className="md:hidden"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        close();
        menu.current?.querySelector("summary")?.focus();
      }}
    >
      <summary className="cursor-pointer list-none px-3 py-3 [&::-webkit-details-marker]:hidden">Меню</summary>
      <nav aria-label="Разделы" className="gutter absolute inset-x-0 top-full flex flex-col bg-ink pt-2 pb-6">
        {links.map((link) => (
          <a key={link.href} href={link.href} onClick={close} className="display py-2 text-5xl">
            {link.label}
          </a>
        ))}
      </nav>
    </details>
  );
}
