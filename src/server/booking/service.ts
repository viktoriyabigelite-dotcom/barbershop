import { randomBytes } from "node:crypto";
import { normalizePhone } from "@/components/booking/phone";
import { Prisma, type Booking, type PrismaClient } from "@/generated/prisma/client";
import type { BookingSource, PaymentMode } from "@/generated/prisma/enums";
import { addDays, shopInstant, shopNow } from "@/lib/time";
import { BookingError } from "./errors";
import { dayPlan, getAvailableSlots, type SlotQuery } from "./slots";

/** Единственное место, где записи создаются, переносятся и отменяются (spec.md, раздел 5.2). */
export const HOLD_MIN = 15;
export const CLIENT_CHANGE_LIMIT_MIN = 120;

const MINUTE_MS = 60_000;
/** Одновременные запросы к одному мастеру ждут друг друга, поэтому запас больше стандартных 5 секунд. */
const TRANSACTION = { maxWait: 20_000, timeout: 20_000 };

type Tx = Prisma.TransactionClient;
type Audience = SlotQuery["audience"];

/** Клиент из Telegram или админки уже известен, на сайте он представляется именем и телефоном. */
export type BookingClient = { id: string } | { name: string; phone: string };

export type CreateBookingInput = {
  idempotencyKey: string;
  barberId: string;
  serviceId: string;
  startsAt: Date;
  client: BookingClient;
  source: BookingSource;
  paymentMode: PaymentMode;
};

/** Кто меняет запись. Идентификаторы берутся из сессии, никогда из запроса. */
export type Actor = { role: "CLIENT"; clientId: string } | { role: "BARBER"; barberId: string } | { role: "ADMIN" };

/** Блокировка календаря мастера до конца транзакции. Её же берёт изменение графика. */
export async function lockBarber(tx: Tx, barberId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`barber:${barberId}`}, 0))`;
}

/** Просроченные брони освобождают время и без cron. Иначе их не пропустил бы запрет пересечений в базе. */
async function expireHolds(tx: Tx, barberId: string, now: Date) {
  await tx.booking.updateMany({ where: { barberId, status: "PENDING", holdExpiresAt: { lte: now } }, data: { status: "EXPIRED" } });
}

/** График, исключения и активные записи мастера за период: всё, что нужно для getAvailableSlots. */
export function calendarSelect(from: string, to: string) {
  const day = (date: string) => new Date(`${date}T00:00:00Z`);
  return {
    schedule: true,
    scheduleExceptions: { where: { status: "APPROVED", dateFrom: { lte: day(to) }, dateTo: { gte: day(from) } } },
    bookings: {
      where: { status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { lt: shopInstant(addDays(to, 1), 0) }, endsAt: { gt: shopInstant(from, 0) } },
      select: { id: true, status: true, startsAt: true, endsAt: true, holdExpiresAt: true },
    },
  } satisfies Prisma.BarberSelect;
}

export async function loadCalendar(tx: Tx, barberId: string, from: string, to: string) {
  const barber = await tx.barber.findUnique({ where: { id: barberId }, select: { isActive: true, ...calendarSelect(from, to) } });
  if (!barber?.isActive) throw new BookingError("VALIDATION", "Этот мастер сейчас не принимает записи");
  return { schedule: barber.schedule, exceptions: barber.scheduleExceptions, bookings: barber.bookings };
}

/** Проверяет время тем же расчётом, который показывает слоты. При переносе своя запись не мешает. */
async function assertFree(tx: Tx, { barberId, startsAt, durationMin, audience, now, ignoreId }: { barberId: string; startsAt: Date; durationMin: number; audience: Audience; now: Date; ignoreId?: string }) {
  const { date } = shopNow(startsAt);
  const { schedule, exceptions, bookings } = await loadCalendar(tx, barberId, date, date);
  if (dayPlan(date, schedule, exceptions).open.length === 0) throw new BookingError("BARBER_UNAVAILABLE");
  const slots = getAvailableSlots({ from: date, to: date, durationMin, now, audience, schedule, exceptions, bookings: bookings.filter((booking) => booking.id !== ignoreId) });
  if (!slots.some((slot) => slot.startsAt.getTime() === startsAt.getTime())) throw new BookingError("SLOT_TAKEN");
}

/** Последний рубеж: если запись появилась в обход блокировки, пересечение отклоняет сама база (23P01). */
async function transact<T>(db: PrismaClient, work: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await db.$transaction(work, TRANSACTION);
  } catch (error) {
    if (error instanceof Error && error.message.includes("booking_no_overlap")) throw new BookingError("SLOT_TAKEN");
    // Очередь к мастеру не успела подойти. Ничего не записано, запрос можно повторить с тем же ключом.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2028") throw new BookingError("BUSY", undefined, { retryAfter: 2 });
    throw error;
  }
}

/** Быстрый отказ одним запросом: при наплыве на одно время очередь не ждёт полного расчёта. */
async function assertNotOccupied(tx: Tx, barberId: string, startsAt: Date) {
  const occupied = await tx.booking.findFirst({ where: { barberId, status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { lte: startsAt }, endsAt: { gt: startsAt } }, select: { id: true } });
  if (occupied) throw new BookingError("SLOT_TAKEN");
}

function readClient(client: BookingClient): BookingClient {
  if ("id" in client) return client;
  const name = client.name.trim();
  const phone = normalizePhone(client.phone);
  if (!name || !phone) throw new BookingError("VALIDATION", "Укажите имя и полный номер телефона");
  return { name, phone };
}

/** Телефон с сайта не подтверждён, поэтому имя уже известного клиента не меняется. */
async function resolveClientId(tx: Tx, client: BookingClient) {
  if ("id" in client) return client.id;
  const saved = await tx.client.upsert({ where: { phone: client.phone }, create: client, update: {}, select: { id: true } });
  return saved.id;
}

/** Повтор запроса должен описывать ту же запись. После переноса время законно отличается. */
function isSameRequest(saved: Booking, savedPhone: string | null, input: CreateBookingInput, client: BookingClient) {
  const sameClient = "id" in client ? saved.clientId === client.id : savedPhone === client.phone;
  const sameTime = saved.revision > 0 || saved.startsAt.getTime() === input.startsAt.getTime();
  return sameClient && sameTime && saved.barberId === input.barberId && saved.serviceId === input.serviceId && saved.paymentMode === input.paymentMode;
}

const keyReused = () => new BookingError("VALIDATION", "Этот Idempotency-Key уже использован для другой записи");

export async function createBooking(db: PrismaClient, input: CreateBookingInput, now = new Date()): Promise<Booking> {
  const { idempotencyKey, barberId, serviceId, startsAt, source, paymentMode } = input;
  const client = readClient(input.client);
  if (source === "ADMIN" && paymentMode === "ONLINE") throw new BookingError("VALIDATION", "Запись из админки оплачивается на месте");

  try {
    return await transact(db, async (tx) => {
      await lockBarber(tx, barberId);
      await expireHolds(tx, barberId, now);

      const repeated = await tx.booking.findUnique({ where: { idempotencyKey }, include: { client: { select: { phone: true } } } });
      if (repeated) {
        const { client: owner, ...booking } = repeated;
        if (!isSameRequest(booking, owner.phone, input, client)) throw keyReused();
        return booking;
      }

      await assertNotOccupied(tx, barberId, startsAt);
      const offer = await tx.barberService.findUnique({ where: { barberId_serviceId: { barberId, serviceId } }, include: { service: true } });
      if (!offer?.service.isActive) throw new BookingError("VALIDATION", "Мастер не делает эту услугу");
      const durationMin = offer.durationOverride ?? offer.service.durationMin;
      await assertFree(tx, { barberId, startsAt, durationMin, audience: source === "ADMIN" ? "STAFF" : "CLIENT", now });

      const online = paymentMode === "ONLINE";
      return tx.booking.create({
        data: {
          idempotencyKey,
          barberId,
          serviceId,
          clientId: await resolveClientId(tx, client),
          startsAt,
          endsAt: new Date(startsAt.getTime() + durationMin * MINUTE_MS),
          durationMin,
          priceAmount: offer.priceOverride ?? offer.service.price,
          status: online ? "PENDING" : "CONFIRMED",
          holdExpiresAt: online ? new Date(now.getTime() + HOLD_MIN * MINUTE_MS) : null,
          source,
          paymentMode,
          linkToken: randomBytes(24).toString("base64url"),
        },
      });
    });
  } catch (error) {
    // Тот же ключ одновременно пришёл с другим мастером: блокировки разные, повтор ловит уникальность в базе.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && (await db.booking.count({ where: { idempotencyKey } })) > 0) throw keyReused();
    throw error;
  }
}

/** Находит запись, блокирует календарь её мастера и проверяет права. Дальше запись никто не изменит до конца операции. */
async function openBooking(tx: Tx, bookingId: string, actor: Actor, now: Date) {
  const found = await tx.booking.findUnique({ where: { id: bookingId }, select: { barberId: true, clientId: true } });
  if (!found) throw new BookingError("NOT_FOUND");
  if (actor.role === "CLIENT" && actor.clientId !== found.clientId) throw new BookingError("FORBIDDEN");
  if (actor.role === "BARBER" && actor.barberId !== found.barberId) throw new BookingError("FORBIDDEN");
  await lockBarber(tx, found.barberId);
  await expireHolds(tx, found.barberId, now);
  return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
}

function assertChangeable(booking: Booking, actor: Actor, now: Date) {
  if (booking.status !== "PENDING" && booking.status !== "CONFIRMED") throw new BookingError("NOT_ACTIVE");
  if (actor.role === "CLIENT" && booking.startsAt.getTime() - now.getTime() < CLIENT_CHANGE_LIMIT_MIN * MINUTE_MS) throw new BookingError("TOO_LATE");
}

/** Меняет время той же записи. При отказе старое время остаётся за клиентом. */
export async function rescheduleBooking(db: PrismaClient, { bookingId, startsAt, actor }: { bookingId: string; startsAt: Date; actor: Actor }, now = new Date()): Promise<Booking> {
  return transact(db, async (tx) => {
    const booking = await openBooking(tx, bookingId, actor, now);
    assertChangeable(booking, actor, now);
    // Повторное нажатие: запись уже на этом времени, новые уведомления не нужны.
    if (booking.startsAt.getTime() === startsAt.getTime()) return booking;

    const { barberId, durationMin } = booking;
    await assertFree(tx, { barberId, startsAt, durationMin, audience: actor.role === "CLIENT" ? "CLIENT" : "STAFF", now, ignoreId: bookingId });
    return tx.booking.update({
      where: { id: bookingId },
      // Клиент подтверждал старое время, поэтому подтверждение сбрасывается.
      data: { startsAt, endsAt: new Date(startsAt.getTime() + durationMin * MINUTE_MS), revision: { increment: 1 }, clientConfirmedAt: null },
    });
  });
}

/** Отменяет запись и освобождает время. Повторная отмена ничего не меняет. */
export async function cancelBooking(db: PrismaClient, { bookingId, reason, actor }: { bookingId: string; reason?: string; actor: Actor }, now = new Date()): Promise<Booking> {
  return transact(db, async (tx) => {
    const booking = await openBooking(tx, bookingId, actor, now);
    if (booking.status === "CANCELLED") return booking;
    assertChangeable(booking, actor, now);
    return tx.booking.update({ where: { id: bookingId }, data: { status: "CANCELLED", cancelledBy: actor.role, cancelReason: reason?.trim() || null } });
  });
}
