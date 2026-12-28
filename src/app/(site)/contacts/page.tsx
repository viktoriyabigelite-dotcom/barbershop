import Link from "next/link";
import { LazyMap } from "@/components/site/LazyMap";
import { OpenNow } from "@/components/site/OpenNow";
import { TelegramLink } from "@/components/site/TelegramLink";
import { site } from "@/config/site";
import { pageMetadata, shopJsonLd } from "@/lib/seo";

export const metadata = pageMetadata({ path: "/contacts", title: "Контакты", description: `${site.name}: ${site.city}, ${site.address}. Режим работы, телефон и карта.` });

export default function ContactsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: shopJsonLd() }} />
      <section className="gutter pt-36 pb-16 md:pt-48 md:pb-24">
        <h1 className="display text-[clamp(4.5rem,15vw,16rem)]">{site.address}</h1>
        <p className="mt-6 text-xl">
          {site.city}. <OpenNow />
        </p>
      </section>
      <section aria-label="Связь и режим работы" className="gutter grid gap-12 pb-20 md:grid-cols-3 md:pb-28">
        <div>
          <h2 className="text-steel">Телефон</h2>
          <a href={site.phoneHref} className="link mt-2 inline-block py-1 text-2xl">
            {site.phone}
          </a>
          <div className="mt-6">
            <Link href="/booking" className="btn">
              Записаться онлайн
            </Link>
          </div>
        </div>
        <div>
          <h2 className="text-steel">Режим работы</h2>
          <dl className="mt-3 space-y-3">
            {site.hours.map((row) => (
              <div key={row.days}>
                <dt>{row.days}</dt>
                <dd className="text-xl tabular-nums">{row.time}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="text-steel">Telegram</h2>
          <p className="mt-3 max-w-[36ch]">Через бота можно записаться, перенести визит и получить напоминание.</p>
          <div className="mt-5">
            <TelegramLink>Открыть бота</TelegramLink>
          </div>
        </div>
      </section>
      <LazyMap />
    </>
  );
}
