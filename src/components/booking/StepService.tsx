import { formatPrice, minPrice, priceFor, serviceCategories, services, type Barber, type Service } from "@/data/demo";

type Props = { barber?: Barber; selected?: Service; onPick: (slug: string) => void };

export function StepService({ barber, selected, onPick }: Props) {
  const offered = barber ? services.filter((service) => service.slug in barber.services) : services;
  return (
    <div className="space-y-10">
      {barber && <p className="text-lg text-steel">Показаны услуги, которые делает {barber.name}.</p>}
      {serviceCategories
        .map((category) => ({ category, items: offered.filter((service) => service.category === category) }))
        .filter(({ items }) => items.length > 0)
        .map(({ category, items }) => (
          <section key={category} aria-label={category}>
            <h3 className="mb-2 text-steel">{category}</h3>
            <ul className="space-y-2">
              {items.map((service) => (
                <li key={service.slug}>
                  <button type="button" onClick={() => onPick(service.slug)} aria-pressed={service === selected} className="option">
                    <span className="display text-4xl md:text-5xl">{service.name}</span>
                    <span className="shrink-0 text-right whitespace-nowrap tabular-nums">
                      <span className="block font-semibold">
                        {barber ? "" : "от "}
                        {formatPrice(barber ? priceFor(service, barber) : minPrice(service))}
                      </span>
                      {service.minutes} минут
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
