import Link from "next/link";
import { site } from "@/config/site";
import { nearestSlot } from "@/data/demo";
import { LazyMap } from "./LazyMap";

export function Contacts() {
  return (
    <section id="contacts" aria-labelledby="contacts-title" className="pt-24 pb-6 md:pt-40">
      <div className="gutter">
        <h2 id="contacts-title" className="display slice-in text-[clamp(4.5rem,17vw,18rem)]">
          Кресло свободно
        </h2>
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
          <Link href={`${site.bookingHref}?barber=${nearestSlot.slug}`} prefetch={false} className="btn min-h-16 px-10 text-lg">
            Записаться
          </Link>
          <p className="text-steel md:text-lg">Ближайшее время {nearestSlot.time}</p>
        </div>
      </div>
      <div className="mt-20 grid md:mt-32 md:grid-cols-[1fr_1.6fr]">
        <div className="gutter pb-12 md:pb-0">
          <address className="text-xl not-italic md:text-2xl">
            {site.city}, {site.address}
            <br />
            <a href={site.phoneHref} className="link mt-3 inline-block py-1">
              {site.phone}
            </a>
          </address>
          <dl className="mt-10 space-y-4">
            {site.hours.map((row) => (
              <div key={row.days}>
                <dt className="text-steel">{row.days}</dt>
                <dd className="text-lg tabular-nums">{row.time}</dd>
              </div>
            ))}
          </dl>
        </div>
        <LazyMap />
      </div>
    </section>
  );
}
