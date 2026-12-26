"use client";

import Link from "next/link";
import { findBarber } from "@/data/demo";
import { nextSlot, nextSlotAnywhere } from "@/lib/demo-booking";
import { dayLabel } from "@/lib/time";
import { useNow } from "@/lib/use-now";

const DURATION = 60;

/** Ближайшее время мастера. До загрузки скрипта место уже занято, текст не прыгает. */
export function FreeSlot({ barber: slug, minutes = DURATION }: { barber: string; minutes?: number }) {
  const now = useNow();
  const barber = findBarber(slug);
  const slot = now && barber ? nextSlot(barber, minutes, now) : null;
  if (!now) return <span className="invisible">Сегодня, 00:00</span>;
  return <span className="tabular-nums">{slot ? `${dayLabel(slot.date, now.date)}, ${slot.time}` : "Нет свободного времени"}</span>;
}

/** Самое раннее время в барбершопе с кнопкой записи. */
export function SoonestSlot({ align = "start" }: { align?: "start" | "end" }) {
  const now = useNow();
  const slot = now ? nextSlotAnywhere(DURATION, now) : null;
  return (
    <div className={`flex flex-col items-start gap-4 ${align === "end" ? "md:items-end md:text-right" : ""}`}>
      <p className={slot ? "" : "invisible"}>
        Ближайшее время: {slot && now ? `${dayLabel(slot.date, now.date).toLowerCase()} в ${slot.time}` : "сегодня в 00:00"}
        <br />
        <span className="text-steel">мастер {slot?.barber.name ?? "свободен"}</span>
      </p>
      <Link href={slot ? `/booking?barber=${slot.barber.slug}&date=${slot.date}&time=${slot.time}` : "/booking"} className="btn">
        Занять это время
      </Link>
    </div>
  );
}
