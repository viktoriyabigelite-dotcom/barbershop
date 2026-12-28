import { closingMinutes, OPENING_MINUTES } from "@/config/site";
import { barbers, findBarber, type Barber as DemoBarber } from "@/data/demo";
import { addDays, toMinutes, toTime, weekday, type Moment } from "./time";

/**
 * Имитация расписания и API записи. На Шаге 5 заменяется настоящими запросами,
 * интерфейс getSlots / createBooking остаётся.
 */
export const HORIZON_DAYS = 14;
const STEP = 15;
const LEAD = 30;
const OPEN = OPENING_MINUTES;
const LUNCH: [number, number] = [14 * 60, 15 * 60];

type Barber = { slug: string };

const taken = new Set<string>();
const key = (barber: string, date: string, time: string) => `${barber}|${date}|${time}`;

function hash(text: string) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

const closing = (date: string) => closingMinutes(weekday(date));

export const isDayOff = (barber: Barber, date: string) => findBarber(barber.slug)?.daysOff.includes(weekday(date)) ?? false;

/** Свободное время мастера на день. */
export function slotsFor(barber: Barber, date: string, duration: number, now: Moment): string[] {
  if (isDayOff(barber, date) || date < now.date) return [];
  const busy: [number, number][] = [LUNCH];
  for (let i = 0; i < 6; i++) {
    const seed = hash(`${barber.slug}${date}${i}`);
    const start = OPEN + (seed % 20) * 30;
    busy.push([start, start + 45 + ((seed >>> 8) % 3) * 15]);
  }
  const slots: string[] = [];
  const earliest = date === now.date ? now.minutes + LEAD : 0;
  for (let start = OPEN; start + duration <= closing(date); start += STEP) {
    if (start < earliest || busy.some(([from, to]) => start < to && start + duration > from)) continue;
    const time = toTime(start);
    if (!taken.has(key(barber.slug, date, time))) slots.push(time);
  }
  return slots;
}

export type NextSlot<T extends Barber = DemoBarber> = { barber: T; date: string; time: string };

export function nextSlot<T extends Barber>(barber: T, duration: number, now: Moment): NextSlot<T> | null {
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const date = addDays(now.date, i);
    const [time] = slotsFor(barber, date, duration, now);
    if (time) return { barber, date, time };
  }
  return null;
}

export function nextSlotAnywhere(duration: number, now: Moment): NextSlot | null {
  const found = barbers.map((barber) => nextSlot(barber, duration, now)).filter((slot) => slot !== null);
  return found.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0] ?? null;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getSlots(barber: Barber, date: string, duration: number, now: Moment, fail: boolean) {
  await pause(450);
  if (fail) throw new Error("Не удалось загрузить время");
  return slotsFor(barber, date, duration, now);
}

export type BookingResult = { ok: true; token: string } | { ok: false; code: "SLOT_TAKEN" };

export async function createBooking(barber: Barber, date: string, time: string, duration: number, now: Moment, fail: boolean): Promise<BookingResult> {
  await pause(900);
  const conflict = fail || !slotsFor(barber, date, duration, now).includes(time);
  // Занятым становится весь отрезок, а не только его начало.
  const chosen = toMinutes(time);
  for (let start = OPEN; start < closing(date); start += STEP) {
    if (Math.abs(start - chosen) < duration) taken.add(key(barber.slug, date, toTime(start)));
  }
  return conflict ? { ok: false, code: "SLOT_TAKEN" } : { ok: true, token: crypto.randomUUID() };
}
