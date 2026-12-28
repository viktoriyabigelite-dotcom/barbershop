import Image from "next/image";
import { FreeSlot } from "@/components/site/FreeSlot";
import { formatPrice, formatRating, offerOf, type Barber, type Service } from "@/lib/catalog";

type Props = { barbers: Barber[]; service: Service; selected?: Barber; onPick: (slug: string) => void };

export function StepBarber({ barbers, service, selected, onPick }: Props) {
  return (
    <ul className="grid gap-2 xl:grid-cols-2">
      {barbers
        .map((barber) => ({ barber, offer: offerOf(service, barber), rating: formatRating(barber.rating) }))
        .map(({ barber, offer, rating }) => offer && (
          <li key={barber.slug}>
            <button type="button" onClick={() => onPick(barber.slug)} aria-pressed={barber === selected} className="option option-photo">
              <Image src={barber.photoUrl} alt="" width={900} height={1200} sizes="8rem" className="h-40 w-30 object-cover" />
              <span className="py-4 pr-4 text-left">
                <span className="display block text-5xl">{barber.name}</span>
                <span className="mt-1 block">
                  {barber.grade}
                  {rating && `, ${rating} ★`}
                </span>
                <span className="mt-3 block font-semibold tabular-nums">{formatPrice(offer.price)}</span>
                <span className="block">
                  <FreeSlot barber={barber.slug} minutes={offer.durationMin} />
                </span>
              </span>
            </button>
          </li>
        ))}
    </ul>
  );
}
