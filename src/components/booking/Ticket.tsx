import { site } from "@/config/site";
import { formatPrice, offerOf } from "@/lib/catalog";
import { dayLong } from "@/lib/time";
import type { Choice, Contact, Step } from "./types";

type Props = { choice: Choice; contact?: Contact | null; onEdit?: (step: Step) => void; price?: number };

/** Талон записи: заполняется по ходу выбора, любую строку можно изменить. */
export function Ticket({ choice, contact, onEdit, price }: Props) {
  const { service, barber, date, time } = choice;
  const exact = price ?? (service && offerOf(service, barber)?.price);
  const rows: { step: Step; label: string; value?: string }[] = [
    { step: "service", label: "Услуга", value: service?.name },
    { step: "barber", label: "Мастер", value: barber?.name },
    { step: "time", label: "Время", value: date && time ? `${dayLong(date)}, ${time}` : undefined },
    { step: "details", label: "Имя", value: contact?.name },
  ];
  return (
    <div className="bg-bone px-6 py-6 text-ink">
      <p className="text-2xl font-black tracking-tight">{site.name}</p>
      <dl className="mt-5 space-y-3">
        {rows.map((row) => (
          <div key={row.step} className="grid grid-cols-[1fr_auto] gap-x-4">
            <dt className="text-sm opacity-70">{row.label}</dt>
            <dd className={`col-start-1 min-h-6 font-semibold ${row.value ? "" : "ticket-blank"}`}>{row.value ?? <span className="sr-only">не выбрано</span>}</dd>
            {row.value && onEdit && (
              <dd className="col-start-2 row-span-2 row-start-1">
                <button type="button" className="link -mt-1 cursor-pointer py-2 text-sm" onClick={() => onEdit(row.step)} aria-label={`Изменить: ${row.label}`}>
                  Изменить
                </button>
              </dd>
            )}
          </div>
        ))}
      </dl>
      <p className="display mt-6 min-h-10 text-4xl">{exact !== undefined ? formatPrice(exact) : service ? `от ${formatPrice(service.minPrice)}` : ""}</p>
    </div>
  );
}
