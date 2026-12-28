"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { formatYears, type Barber } from "@/lib/catalog";
import { FreeSlot } from "./FreeSlot";
import { Portrait } from "./Portrait";
import { Rating } from "./Rating";

export function Barbers({ barbers }: { barbers: Barber[] }) {
  const list = useRef<HTMLUListElement>(null);

  // На сенсорных экранах наведения нет: портрет собирается, когда карточка в центре.
  useEffect(() => {
    const root = list.current;
    if (!root || window.matchMedia("(hover: hover)").matches) return;
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) (entry.target as HTMLElement).dataset.whole = String(entry.isIntersecting);
      },
      { threshold: 0.75 },
    );
    root.querySelectorAll(".barber").forEach((card) => watch.observe(card));
    return () => watch.disconnect();
  }, []);

  if (barbers.length === 0) return null;
  return (
    <section id="barbers" aria-labelledby="barbers-title" className="py-24 md:py-40">
      <div className="gutter mb-10 grid items-end gap-6 md:mb-16 md:grid-cols-[1fr_26rem]">
        <h2 id="barbers-title" className="display slice-in text-[clamp(4rem,12vw,12rem)]">
          Выберите руку
        </h2>
        <p className="max-w-[40ch] text-steel md:text-lg">У каждого мастера свой почерк. Смотрите, кому доверить свою голову.</p>
      </div>
      <ul
        ref={list}
        className="reviews-track flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-[clamp(1.25rem,4vw,4rem)]"
      >
        {barbers.map((barber, index) => (
          <li key={barber.slug} className="barber w-[78vw] max-w-[22rem] shrink-0 snap-center lg:w-auto lg:max-w-none">
            <Portrait barber={barber} variant={index} />
            <div className="mt-4 flex items-baseline justify-between gap-3">
              <h3 className="display text-5xl">
                <Link href={`/barbers/${barber.slug}`}>{barber.name}</Link>
              </h3>
              <Rating of={barber} />
            </div>
            <p className="mt-1 text-steel">
              {barber.grade}, опыт {formatYears(barber.experienceYears)}
            </p>
            <p className="mt-3">{barber.headline}</p>
            <p className="mt-1 text-steel">
              <FreeSlot barber={barber.slug} />
            </p>
            <div className="mt-2 flex gap-6">
              <Link href={`/booking?barber=${barber.slug}`} className="link py-2">
                Записаться
              </Link>
              <Link href={`/barbers/${barber.slug}`} className="link py-2" aria-label={`Подробнее: ${barber.name}`}>
                Подробнее
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
