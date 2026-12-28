import type { PrismaClient } from "@/generated/prisma/client";
import { addDays, shopNow } from "@/lib/time";
import { BookingError } from "./errors";
import { loadCalendar } from "./service";
import { CLIENT_HORIZON_DAYS, getAvailableSlots } from "./slots";

/** Услуга у конкретного мастера: его цена (в тийинах) и длительность. */
export type Offer = { barberId: string; serviceId: string; price: number; durationMin: number };
export type DaySlots = { date: string; times: string[] };

export async function findOffer(db: PrismaClient, barber: string, service: string): Promise<Offer> {
  const found = await db.barberService.findFirst({
    where: { barber: { slug: barber, isActive: true }, service: { slug: service, isActive: true } },
    include: { service: { select: { price: true, durationMin: true } } },
  });
  if (!found) throw new BookingError("NOT_FOUND", "Этот мастер не делает выбранную услугу");
  return {
    barberId: found.barberId,
    serviceId: found.serviceId,
    price: found.priceOverride ?? found.service.price,
    durationMin: found.durationOverride ?? found.service.durationMin,
  };
}

/** Свободное время по дням. День без времени тоже в ответе, чтобы календарь показал его недоступным. */
export async function getDays(db: PrismaClient, { barberId, durationMin }: Offer, from: string, to: string, now = new Date()): Promise<DaySlots[]> {
  const calendar = await loadCalendar(db, barberId, from, to);
  const days = new Map<string, string[]>();
  for (let date = from; date <= to; date = addDays(date, 1)) days.set(date, []);
  for (const slot of getAvailableSlots({ from, to, durationMin, now, audience: "CLIENT", ...calendar })) days.get(slot.date)?.push(slot.time);
  return [...days].map(([date, times]) => ({ date, times }));
}

/** Что предложить вместо занятого времени: остальное время этого дня и ближайшую свободную дату. */
export async function getAlternatives(db: PrismaClient, offer: Offer, date: string, now = new Date()) {
  const today = shopNow(now).date;
  const days = await getDays(db, offer, today, addDays(today, CLIENT_HORIZON_DAYS), now);
  const free = days.filter((day) => day.times.length > 0);
  const next = free.find((day) => day.date >= date) ?? free[0];
  return { date, times: days.find((day) => day.date === date)?.times ?? [], nextAvailable: next?.date ?? null };
}
