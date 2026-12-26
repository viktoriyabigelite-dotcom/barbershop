"use client";

import { useRef } from "react";
import Link from "next/link";

type Props = { links: readonly { href: string; label: string }[] };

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
      <summary className="cursor-pointer list-none px-3 py-3 [&::-webkit-details-marker]:hidden">
        <span className="[details[open]_&]:hidden">Меню</span>
        <span className="hidden [details[open]_&]:inline">Закрыть</span>
      </summary>
      <nav aria-label="Разделы" className="gutter absolute inset-x-0 top-full flex h-[calc(100dvh-4rem)] flex-col overflow-y-auto bg-ink pt-6 pb-6">
        {links.map((link) => (
          <Link key={link.href} href={link.href} onClick={close} className="display py-2 text-7xl">
            {link.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
