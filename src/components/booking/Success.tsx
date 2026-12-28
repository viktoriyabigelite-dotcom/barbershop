"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { TelegramLink } from "@/components/site/TelegramLink";
import { site } from "@/config/site";
import { onDay } from "@/lib/time";
import { Ticket } from "./Ticket";
import type { Contact, FullChoice } from "./types";

type Props = { token: string; price: number; choice: FullChoice; contact: Contact };

/** Талон разрезается, как после стрижки: одна часть клиенту, другая мастеру. */
export function Success({ token, price, choice, contact }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const online = contact.payment === "telegram";
  const ticket = <Ticket choice={choice} contact={contact} price={price} />;
  return (
    <div className="gutter grid items-center gap-16 overflow-hidden pt-28 pb-24 lg:min-h-svh lg:grid-cols-[1fr_24rem] lg:gap-24">
      <div>
        <h1 ref={heading} tabIndex={-1} className="display text-[clamp(4.5rem,14vw,14rem)] outline-none">
          {online ? "Время держим" : "Вы записаны"}
        </h1>
        <p className="mt-6 max-w-[46ch] text-xl">
          {contact.name}, ждём вас {onDay(choice.date)}, в {choice.time}. {site.city}, {site.address}.
        </p>
        <p className="mt-3 max-w-[46ch] text-steel">
          {online ? "Оплатите в течение 15 минут, счёт пришлёт бот. Потом время снова станет свободным." : site.telegramBot ? "Бот напомнит о визите. Там же можно перенести или отменить запись, не позже чем за два часа." : "Перенести или отменить запись можно по телефону, хотя бы за два часа до визита."}
        </p>
        <div className="mt-8 flex flex-wrap items-start gap-6">
          {site.telegramBot ? (
            <TelegramLink start={`booking_${token}`}>{online ? "Оплатить в Telegram" : "Получать напоминания в Telegram"}</TelegramLink>
          ) : (
            <a href={site.phoneHref} className="btn">
              {site.phone}
            </a>
          )}
          <Link href="/" className="link py-3">
            На главную
          </Link>
        </div>
      </div>
      <div className="ticket-cut">
        <div className="ticket-half ticket-top">{ticket}</div>
        <div className="ticket-half ticket-bottom" aria-hidden="true">
          {ticket}
        </div>
      </div>
    </div>
  );
}
