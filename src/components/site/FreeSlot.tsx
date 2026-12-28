"use client";

import Link from "next/link";
import { dayLabel } from "@/lib/time";
import { useNearest } from "./use-nearest";

/** Ближайшее время мастера. До загрузки место уже занято, текст не прыгает. */
export function FreeSlot({ barber, service }: { barber: string; service?: string }) {
  const { today, barbers } = useNearest(service);
  if (barbers === undefined) return <span className="invisible">Сегодня, 00:00</span>;
  if (barbers === null) return <span>Время покажем при записи</span>;
  const day = barbers.find((item) => item.barber === barber)?.days[0];
  return <span className="tabular-nums">{day ? `${dayLabel(day.date, today)}, ${day.times[0]}` : "Нет свободного времени"}</span>;
}

/** Самое раннее время в барбершопе с кнопкой записи. */
export function SoonestSlot({ align = "start" }: { align?: "start" | "end" }) {
  const { today, barbers } = useNearest();
  const slot = barbers
    ?.flatMap(({ barber, name, days }) => days.slice(0, 1).map(({ date, times }) => ({ barber, name, date, time: times[0] ?? "" })))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];
  return (
    <div className={`flex flex-col items-start gap-4 ${align === "end" ? "md:items-end md:text-right" : ""}`}>
      <p className={slot ? "" : "invisible"}>
        Ближайшее время: {slot ? `${dayLabel(slot.date, today).toLowerCase()} в ${slot.time}` : "сегодня в 00:00"}
        <br />
        <span className="text-steel">мастер {slot?.name ?? "свободен"}</span>
      </p>
      <Link href={slot ? `/booking?barber=${slot.barber}&date=${slot.date}&time=${slot.time}` : "/booking"} className="btn">
        {slot || barbers === undefined ? "Занять это время" : "Записаться"}
      </Link>
    </div>
  );
}
