import { formatPrice, offerOf } from "@/lib/catalog";
import { onDay } from "@/lib/time";
import { prettyPhone } from "./phone";
import type { Contact, FullChoice } from "./types";

type Props = { choice: FullChoice; contact: Contact; sending: boolean; failed: boolean; onSubmit: () => void };

export function StepConfirm({ choice, contact, sending, failed, onSubmit }: Props) {
  const { service, barber, date, time } = choice;
  const { price, durationMin } = offerOf(service, barber) ?? service;
  return (
    <div className="max-w-2xl">
      <p className="text-[clamp(1.375rem,2.4vw,2rem)] leading-snug font-medium">
        {contact.name}, ждём вас {onDay(date)}, в {time}. {service.name}, мастер {barber.name}, {durationMin} минут.
      </p>
      <p className="mt-4 text-lg text-steel">
        {formatPrice(price)}, оплата {contact.payment === "telegram" ? "в Telegram" : "в барбершопе"}. Ваш номер: {prettyPhone(contact.phone)}.
      </p>
      {failed && (
        <p role="alert" className="mt-6 border-2 border-tonic px-5 py-4 text-lg">
          Не удалось отправить запись. Проверьте интернет и нажмите ещё раз.
        </p>
      )}
      <button type="button" onClick={onSubmit} disabled={sending} className="btn mt-8 min-h-16 min-w-56 cursor-pointer px-10 text-lg disabled:cursor-wait disabled:opacity-60">
        {sending ? "Записываем…" : "Записаться"}
      </button>
    </div>
  );
}
