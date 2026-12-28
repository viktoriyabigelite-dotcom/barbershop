import Link from "next/link";
import { PageTitle } from "@/components/site/PageTitle";
import { formatPrice, groupByCategory } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { siteServices } from "@/server/site-catalog";

export const metadata = pageMetadata({
  path: "/services",
  title: "Услуги и цены",
  description: "Стрижки, борода, бритьё опасной бритвой и уход: цены и длительность.",
});

export default async function ServicesPage() {
  const categories = groupByCategory(await siteServices());
  return (
    <>
      <PageTitle title="Услуги и цены">Цена зависит от мастера, поэтому указана начальная. Точную увидите при записи.</PageTitle>
      <div className="space-y-20 pb-28 md:space-y-32 md:pb-40">
        {categories.map(({ category, items }) => (
          <section key={category} aria-label={category} className="lg:grid lg:grid-cols-[20rem_1fr]">
            <h2 className="gutter mb-4 text-xl text-steel lg:sticky lg:top-28 lg:self-start lg:pt-5 lg:pr-0">{category}</h2>
            <ul>
              {items.map((service) => (
                <li key={service.slug}>
                  <Link href={`/booking?service=${service.slug}`} className="price-row gutter grid gap-x-8 gap-y-2 py-5 md:grid-cols-[1fr_auto] lg:pl-8">
                    <h3 className="display text-[clamp(2.5rem,6vw,5.5rem)]">{service.name}</h3>
                    <p className="flex items-baseline gap-4 tabular-nums md:flex-col md:items-end md:justify-center md:gap-0 md:text-right">
                      <span className="text-xl font-semibold">от {formatPrice(service.minPrice)}</span>
                      <span>{service.durationMin} минут</span>
                    </p>
                    <p className="max-w-[56ch]">{service.description}</p>
                    <p className="font-semibold md:text-right">Записаться</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
