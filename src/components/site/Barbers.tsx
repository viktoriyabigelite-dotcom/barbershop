"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { site } from "@/config/site";
import { barbers } from "@/data/demo";

const SHIFTS = [
  [-9, 6, -4, 11, -7, 5, -12],
  [7, -10, 5, -6, 12, -8, 4],
  [-6, 9, -12, 5, -5, 10, -7],
  [10, -5, 8, -11, 6, -9, 7],
];

export function Barbers() {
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
            <div className="strips" role="img" aria-label={`Портрет: ${barber.name}`} style={{ "--photo": `url(${barber.image})` } as CSSProperties}>
              {SHIFTS[index % SHIFTS.length]?.map((shift, strip) => (
                <i key={strip} style={{ "--i": strip, "--shift": `${shift}%` } as CSSProperties} />
              ))}
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-3">
              <h3 className="display text-5xl">{barber.name}</h3>
              <span className="text-steel tabular-nums" aria-label={`Рейтинг ${barber.rating} из 5`}>
                {barber.rating} ★
              </span>
            </div>
            <p className="mt-1 text-steel">
              {barber.grade}, опыт {barber.years}
            </p>
            <p className="mt-3">{barber.note}</p>
            <Link href={`${site.bookingHref}?barber=${barber.slug}`} prefetch={false} className="link mt-3 inline-block py-2">
              {barber.nextSlot}, записаться
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
