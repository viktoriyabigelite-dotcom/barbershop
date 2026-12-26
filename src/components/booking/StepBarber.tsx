import Image from "next/image";
import { FreeSlot } from "@/components/site/FreeSlot";
import { barbers, formatPrice, priceFor, type Barber, type Service } from "@/data/demo";

type Props = { service: Service; selected?: Barber; onPick: (slug: string) => void };

export function StepBarber({ service, selected, onPick }: Props) {
  return (
    <ul className="grid gap-2 xl:grid-cols-2">
      {barbers
        .filter((barber) => service.slug in barber.services)
        .map((barber) => (
          <li key={barber.slug}>
            <button type="button" onClick={() => onPick(barber.slug)} aria-pressed={barber === selected} className="option option-photo">
              <Image src={barber.image} alt="" width={900} height={1200} sizes="8rem" className="h-40 w-30 object-cover" />
              <span className="py-4 pr-4 text-left">
                <span className="display block text-5xl">{barber.name}</span>
                <span className="mt-1 block">
                  {barber.grade}, {barber.rating} ★
                </span>
                <span className="mt-3 block font-semibold tabular-nums">{formatPrice(priceFor(service, barber))}</span>
                <span className="block">
                  <FreeSlot barber={barber.slug} minutes={service.minutes} />
                </span>
              </span>
            </button>
          </li>
        ))}
    </ul>
  );
}
