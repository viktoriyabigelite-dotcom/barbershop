import type { PrismaClient } from "@/generated/prisma/client";
import { addDays, shopNow } from "@/lib/time";
import { BookingError } from "./errors";
import { calendarSelect, loadCalendar } from "./service";
import { CLIENT_HORIZON_DAYS, dayPlan, getAvailableSlots } from "./slots";

const NEAREST_DAYS = 3;
/** Пока услуга не выбрана, ищем час: столько занимает обычная стрижка. */
const DEFAULT_DURATION_MIN = 60;

/** Услуга у конкретного мастера: его цена (в тийинах) и длительность. */
export type Offer = { barberId: string; serviceId: string; price: number; durationMin: number };
/** isWorking отличает выходной от дня, в котором всё занято. */
export type DaySlots = { date: string; isWorking: boolean; times: string[] };
export type NearestDays = { barber: string; name: string; days: Pick<DaySlots, "date" | "times">[] };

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
  return [...days].map(([date, times]) => ({ date, isWorking: dayPlan(date, calendar.schedule, calendar.exceptions).open.length > 0, times }));
}

/** Ближайшие свободные дни всех мастеров одним запросом, для карточек. */
export async function getNearest(db: PrismaClient, service?: string, now = new Date()): Promise<NearestDays[]> {
  const from = shopNow(now).date;
  const to = addDays(from, CLIENT_HORIZON_DAYS);
  const offered = { service: { slug: service ?? "", isActive: true } };
  const barbers = await db.barber.findMany({
    where: { isActive: true, services: { some: service ? offered : { service: { isActive: true } } } },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, name: true, services: { where: offered, select: { durationOverride: true, service: { select: { durationMin: true } } } }, ...calendarSelect(from, to) },
  });
  return barbers.map(({ slug, name, services: [offer], schedule, scheduleExceptions: exceptions, bookings }) => {
    const durationMin = offer ? (offer.durationOverride ?? offer.service.durationMin) : DEFAULT_DURATION_MIN;
    const days = new Map<string, string[]>();
    for (const { date, time } of getAvailableSlots({ from, to, durationMin, now, audience: "CLIENT", schedule, exceptions, bookings })) {
      if (!days.has(date) && days.size === NEAREST_DAYS) break;
      days.set(date, [...(days.get(date) ?? []), time]);
    }
    return { barber: slug, name, days: [...days].map(([date, times]) => ({ date, times })) };
  });
}

/** Что предложить вместо занятого времени: остальное время этого дня и ближайшую свободную дату. */
export async function getAlternatives(db: PrismaClient, offer: Offer, date: string, now = new Date()) {
  const today = shopNow(now).date;
  const days = await getDays(db, offer, today, addDays(today, CLIENT_HORIZON_DAYS), now);
  const free = days.filter((day) => day.times.length > 0);
  const next = free.find((day) => day.date >= date) ?? free[0];
  return { date, times: days.find((day) => day.date === date)?.times ?? [], nextAvailable: next?.date ?? null };
}
