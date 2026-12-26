"use client";

import Link from "next/link";
import { findBarber } from "@/data/demo";
import { HORIZON_DAYS, slotsFor } from "@/lib/demo-booking";
import { addDays, dayLabel, weekdayShort } from "@/lib/time";
import { useNow } from "@/lib/use-now";

/** Три ближайших рабочих дня мастера. */
export function NearestDays({ barber: slug }: { barber: string }) {
  const now = useNow();
  const barber = findBarber(slug);
  if (!barber) return null;
  const days = now
    ? Array.from({ length: HORIZON_DAYS }, (_, i) => addDays(now.date, i))
        .map((date) => ({ date, slots: slotsFor(barber, date, 60, now) }))
        .filter((day) => day.slots.length > 0)
        .slice(0, 3)
    : [];
  return (
    <section aria-labelledby="slots-title" className="gutter py-24 md:py-36">
      <h2 id="slots-title" className="display text-[clamp(3.5rem,9vw,9rem)]">
        Когда свободен
      </h2>
      <div className="mt-10 grid min-h-52 gap-10 md:grid-cols-3">
        {days.map((day) => (
          <div key={day.date}>
            <h3 className="text-xl">
              {dayLabel(day.date, now?.date ?? "")} <span className="text-steel">{weekdayShort(day.date)}</span>
            </h3>
            <ul className="mt-4 grid grid-cols-3 gap-2">
              {day.slots.slice(0, 9).map((time) => (
                <li key={time}>
                  <Link href={`/booking?barber=${slug}&date=${day.date}&time=${time}`} className="slot">
                    {time}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Link href={`/booking?barber=${slug}`} className="link mt-8 inline-block py-2">
        Все дни и время
      </Link>
    </section>
  );
}
