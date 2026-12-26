import type { CSSProperties } from "react";
import Link from "next/link";
import { site } from "@/config/site";
import { nearestSlot } from "@/data/demo";
import { HairName } from "./HairName";

export function Hero() {
  const half = Math.ceil(site.name.length / 2);
  const sizing = { "--letters": site.name.length, "--half": half } as CSSProperties;
  return (
    <HairName>
      <h1 className="flex flex-1 items-center justify-center" style={sizing}>
        <span className="hero-name" aria-hidden="true">
          <span data-hair-row>{site.name.slice(0, half)}</span>
          <span data-hair-row>{site.name.slice(half)}</span>
        </span>
        <span className="sr-only">
          {site.name}. {site.tagline}
        </span>
      </h1>
      <div className="gutter relative z-10 grid items-end gap-6 pb-8 md:grid-cols-[1fr_auto] md:pb-12">
        <div>
          <p className="display text-[clamp(3rem,7vw,6.5rem)]">Снимем лишнее</p>
          <p className="mt-3 max-w-[44ch] text-steel md:text-lg">
            {site.tagline}. Стрижём, бреем и приводим бороду в порядок.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4 md:items-end md:text-right">
          <p>
            Ближайшее время {nearestSlot.time}
            <br />
            <span className="text-steel">мастер {nearestSlot.barber}</span>
          </p>
          <Link href={`${site.bookingHref}?barber=${nearestSlot.slug}`} prefetch={false} className="btn">
            Занять это время
          </Link>
        </div>
      </div>
    </HairName>
  );
}
