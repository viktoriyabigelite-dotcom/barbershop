import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { HairName } from "@/components/site/HairName";
import { SiteShell } from "@/components/site/SiteShell";

export const metadata: Metadata = { title: "Страница не найдена" };

export default function NotFound() {
  return (
    <SiteShell>
      <HairName>
        <h1 className="flex flex-1 items-center justify-center" style={{ "--letters": 3, "--half": 3 } as CSSProperties}>
          <span className="hero-name" aria-hidden="true">
            <span data-hair-row>404</span>
          </span>
          <span className="sr-only">Страница не найдена</span>
        </h1>
        <div className="gutter relative z-10 pb-10 md:pb-14">
          <p className="display text-[clamp(3rem,7vw,6.5rem)]">Эту страницу сбрили</p>
          <div className="mt-5 flex flex-wrap items-center gap-6">
            <Link href="/" className="btn">
              На главную
            </Link>
            <Link href="/booking" className="link py-2">
              Записаться
            </Link>
          </div>
        </div>
      </HairName>
    </SiteShell>
  );
}
