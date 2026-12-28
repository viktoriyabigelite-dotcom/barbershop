import type { BookingStatus, RequestStatus, ScheduleExceptionType } from "@/generated/prisma/enums";
import { addDays, shopInstant, shopNow, toTime, weekday } from "@/lib/time";

/** Расчёт свободного времени (spec.md, раздел 5.1). Чистая функция: данные мастера приходят готовыми, базы здесь нет. */
export const SLOT_STEP_MIN = 15;
export const CLIENT_LEAD_MIN = 30;
export const CLIENT_HORIZON_DAYS = 30;

const DAY_MIN = 24 * 60;
const MINUTE_MS = 60_000;

/** Поля совпадают со строками Prisma, поэтому результат запроса передаётся без преобразований. */
export type ScheduleDay = { weekday: number; isWorking: boolean; startMin: number; endMin: number; breakStart: number | null; breakEnd: number | null };
export type ExceptionRow = { type: ScheduleExceptionType; status: RequestStatus; dateFrom: Date; dateTo: Date; startMin: number | null; endMin: number | null };
export type BusyBooking = { status: BookingStatus; startsAt: Date; endsAt: Date; holdExpiresAt: Date | null };

export type SlotQuery = {
  /** Первый и последний день включительно, ГГГГ-ММ-ДД по Ташкенту. */
  from: string;
  to: string;
  durationMin: number;
  now: Date;
  /** Администратора не ограничивают запас 30 минут и горизонт 30 дней, но прошедшее время не предлагается и ему. */
  audience: "CLIENT" | "STAFF";
  schedule: ScheduleDay[];
  exceptions: ExceptionRow[];
  bookings: BusyBooking[];
};

export type Slot = { date: string; time: string; startsAt: Date; endsAt: Date };

/** Отрезок в минутах от полуночи, конец не входит: записи встык разрешены, как и в booking_no_overlap. */
type Range = { start: number; end: number };

const CLOSING: ReadonlySet<ScheduleExceptionType> = new Set(["DAY_OFF", "VACATION", "SICK_LEAVE"]);

const range = (start: number | null, end: number | null): Range[] => (start === null || end === null ? [] : [{ start, end }]);

/** Дата без времени (@db.Date) приходит из Prisma полуночью UTC. */
const dateKey = (value: Date) => value.toISOString().slice(0, 10);

/** Просроченная бронь освобождает время сразу, даже если cron её ещё не снял. */
function holdsTime(booking: BusyBooking, now: Date) {
  if (booking.status === "CONFIRMED") return true;
  return booking.status === "PENDING" && (booking.holdExpiresAt === null || booking.holdExpiresAt > now);
}

/** Рабочие часы и перерывы на дату. Пустой open: мастер не работает. */
export function dayPlan(date: string, schedule: ScheduleDay[], exceptions: ExceptionRow[]): { open: Range[]; breaks: Range[] } {
  const active = exceptions.filter((item) => item.status === "APPROVED" && dateKey(item.dateFrom) <= date && date <= dateKey(item.dateTo));
  if (active.some((item) => CLOSING.has(item.type))) return { open: [], breaks: [] };

  const hoursOf = (type: ScheduleExceptionType) => active.filter((item) => item.type === type).flatMap((item) => range(item.startMin, item.endMin));
  const usual = schedule.find((day) => day.weekday === weekday(date));
  const custom = hoursOf("CUSTOM_HOURS");
  const open = custom.length > 0 ? custom : usual?.isWorking ? range(usual.startMin, usual.endMin) : [];
  // Обед остаётся и при особых часах: они меняют только начало и конец дня.
  const lunch = usual ? range(usual.breakStart, usual.breakEnd) : [];
  return { open, breaks: [...lunch, ...hoursOf("EXTRA_BREAK")] };
}

export function getAvailableSlots({ from, to, durationMin, now, audience, schedule, exceptions, bookings }: SlotQuery): Slot[] {
  const today = shopNow(now).date;
  const isClient = audience === "CLIENT";
  const earliest = now.getTime() + (isClient ? CLIENT_LEAD_MIN * MINUTE_MS : 0);
  const horizon = addDays(today, CLIENT_HORIZON_DAYS);
  const lastDate = isClient && horizon < to ? horizon : to;
  const held = bookings.filter((booking) => holdsTime(booking, now));

  const slots: Slot[] = [];
  for (let date = from < today ? today : from; date <= lastDate; date = addDays(date, 1)) {
    const { open, breaks } = dayPlan(date, schedule, exceptions);
    if (open.length === 0) continue;

    const midnight = shopInstant(date, 0).getTime();
    const toMin = (value: Date) => (value.getTime() - midnight) / MINUTE_MS;
    const busy = [...breaks, ...held.map((booking) => ({ start: toMin(booking.startsAt), end: toMin(booking.endsAt) }))];

    for (let start = 0; start + durationMin <= DAY_MIN; start += SLOT_STEP_MIN) {
      const end = start + durationMin;
      if (!open.some((window) => window.start <= start && end <= window.end)) continue;
      if (busy.some((item) => start < item.end && item.start < end)) continue;
      const startsAt = new Date(midnight + start * MINUTE_MS);
      if (startsAt.getTime() < earliest) continue;
      slots.push({ date, time: toTime(start), startsAt, endsAt: new Date(midnight + end * MINUTE_MS) });
    }
  }
  return slots;
}
