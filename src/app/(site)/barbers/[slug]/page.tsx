import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/site/Gallery";
import { NearestDays } from "@/components/site/NearestDays";
import { Portrait } from "@/components/site/Portrait";
import { Reviews } from "@/components/site/Reviews";
import { barbers, findBarber, formatPrice, priceFor, reviews, servicesOf } from "@/data/demo";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => barbers.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const barber = findBarber((await params).slug);
  return barber ? { title: `${barber.name}, ${barber.grade.toLowerCase()}`, description: `${barber.note}. ${barber.bio}` } : {};
}

export default async function BarberPage({ params }: Props) {
  const barber = findBarber((await params).slug);
  if (!barber) notFound();
  const index = barbers.indexOf(barber);
  const next = barbers[(index + 1) % barbers.length] ?? barber;

  return (
    <>
      <section className="relative grid pt-16 md:min-h-svh md:grid-cols-[1fr_minmax(0,min(42vw,72svh))]">
        <div className="gutter relative z-10 flex flex-col justify-end pt-8 pb-10 md:pb-16">
          <h1 className="display text-[clamp(6rem,21vw,23rem)] md:-mr-[18vw]">{barber.name}</h1>
          <p className="mt-5 text-lg md:text-xl">{barber.note}</p>
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            {[
              ["Уровень", barber.grade],
              ["Опыт", barber.years],
              ["Рейтинг", `${barber.rating} ★`],
            ].map(([term, value]) => (
              <div key={term}>
                <dt className="text-steel">{term}</dt>
                <dd className="text-lg tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <Link href={`/booking?barber=${barber.slug}`} className="btn mt-8 self-start">
            Записаться к {barber.nameTo}
          </Link>
        </div>
        <div className="order-first md:order-none md:self-end">
          <Portrait barber={barber} variant={index} assemble />
        </div>
      </section>

      <section aria-labelledby="about-barber" className="gutter grid gap-10 py-24 md:grid-cols-2 md:gap-[8vw] md:py-36">
        <h2 id="about-barber" className="sr-only">
          О мастере
        </h2>
        <p className="text-[clamp(1.5rem,2.6vw,2.5rem)] leading-tight font-medium">{barber.bio}</p>
        <div>
          <p className="max-w-[52ch] text-lg text-steel">{barber.approach}</p>
          <ul className="mt-8 flex flex-wrap gap-2" aria-label="Специализация">
            {barber.tags.map((tag) => (
              <li key={tag} className="bg-graphite px-4 py-2">
                {tag}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Gallery works={barber.works} />
      <NearestDays barber={barber.slug} />

      <section aria-labelledby="barber-prices" className="py-24 md:py-36">
        <h2 id="barber-prices" className="gutter display mb-8 text-[clamp(3.5rem,9vw,9rem)]">
          Услуги и цены
        </h2>
        <ul>
          {servicesOf(barber).map((service) => (
            <li key={service.slug}>
              <Link
                href={`/booking?barber=${barber.slug}&service=${service.slug}`}
                className="price-row gutter grid grid-cols-[1fr_auto] items-baseline gap-x-6 py-4 md:grid-cols-[1fr_8rem_12rem_8rem]"
              >
                <span className="display text-[clamp(2rem,4vw,3.75rem)]">{service.name}</span>
                <span className="order-last md:order-none">{service.minutes} минут</span>
                <span className="text-right text-lg font-semibold tabular-nums">{formatPrice(priceFor(service, barber))}</span>
                <span className="hidden text-right font-semibold md:block">Записаться</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Reviews title={`Отзывы о работе: ${barber.name}`} items={reviews.filter((review) => review.barber === barber.slug)} compact />

      <Link href={`/barbers/${next.slug}`} className="price-row gutter flex flex-wrap items-end justify-between gap-6 py-16 md:py-24">
        <span className="display text-[clamp(4rem,14vw,14rem)]">{next.name}</span>
        <span className="pb-3 text-lg">Следующий мастер. {next.note}</span>
      </Link>
    </>
  );
}
