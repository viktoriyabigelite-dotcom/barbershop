"use client";

import Link from "next/link";
import { dayLabel, weekdayShort } from "@/lib/time";
import { useNearest } from "./use-nearest";

/** Ближайшие свободные дни мастера. */
export function NearestDays({ barber }: { barber: string }) {
  const { today, barbers } = useNearest();
  const days = barbers?.find((item) => item.barber === barber)?.days ?? [];
  return (
    <section aria-labelledby="slots-title" className="gutter py-24 md:py-36">
      <h2 id="slots-title" className="display text-[clamp(3.5rem,9vw,9rem)]">
        Когда свободен
      </h2>
      <div className="mt-10 grid min-h-52 gap-10 md:grid-cols-3">
        {barbers !== undefined && days.length === 0 && (
          <p className="text-lg text-steel md:col-span-3">{barbers ? "На ближайший месяц всё занято." : "Не удалось загрузить время. Оно появится при записи."}</p>
        )}
        {days.map((day) => (
          <div key={day.date}>
            <h3 className="text-xl">
              {dayLabel(day.date, today)} <span className="text-steel">{weekdayShort(day.date)}</span>
            </h3>
            <ul className="mt-4 grid grid-cols-3 gap-2">
              {day.times.slice(0, 9).map((time) => (
                <li key={time}>
                  <Link href={`/booking?barber=${barber}&date=${day.date}&time=${time}`} className="slot">
                    {time}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Link href={`/booking?barber=${barber}`} className="link mt-8 inline-block py-2">
        Все дни и время
      </Link>
    </section>
  );
}
