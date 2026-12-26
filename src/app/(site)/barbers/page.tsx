import type { Metadata } from "next";
import Link from "next/link";
import { FreeSlot } from "@/components/site/FreeSlot";
import { PageTitle } from "@/components/site/PageTitle";
import { Portrait } from "@/components/site/Portrait";
import { barbers } from "@/data/demo";

export const metadata: Metadata = {
  title: "Мастера",
  description: "Барберы ZULF: специализация, опыт, рейтинг и ближайшее свободное время.",
};

export default function BarbersPage() {
  return (
    <>
      <PageTitle title="Мастера">Выбирайте по почерку. Внутри каждой карточки работы, цены и свободное время.</PageTitle>
      <ul className="gutter grid gap-x-[6vw] gap-y-20 pb-28 md:grid-cols-2 md:pb-48">
        {barbers.map((barber, index) => (
          <li key={barber.slug} className={`barber ${index % 2 ? "md:translate-y-32" : ""}`}>
            <Portrait barber={barber} variant={index} />
            <div className="mt-5 flex items-baseline justify-between gap-4">
              <h2 className="display text-[clamp(3.5rem,8vw,7.5rem)]">{barber.name}</h2>
              <span className="text-lg text-steel tabular-nums" aria-label={`Рейтинг ${barber.rating} из 5`}>
                {barber.rating} ★
              </span>
            </div>
            <p className="mt-2 text-steel">
              {barber.grade}, опыт {barber.years}
            </p>
            <p className="mt-3 text-lg">{barber.note}</p>
            <p className="mt-1 text-steel">
              Ближайшее время: <FreeSlot barber={barber.slug} />
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-6">
              <Link href={`/booking?barber=${barber.slug}`} className="btn">
                Записаться
              </Link>
              <Link href={`/barbers/${barber.slug}`} className="link py-2" aria-label={`Подробнее: ${barber.name}`}>
                Подробнее
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
