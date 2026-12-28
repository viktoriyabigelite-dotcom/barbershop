import { randomInt, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { shopInstant, toMinutes } from "@/lib/time";
import type { BookingErrorCode } from "@/server/booking/errors";
import { createBooking, type CreateBookingInput } from "@/server/booking/service";

export const DAY = "2030-01-15";
export const at = (time: string, date = DAY) => shopInstant(date, toMinutes(time));
/** «Сейчас» для всех проверок: полдень накануне. */
export const NOW = at("12:00", "2030-01-14");
export const later = (minutes: number, from = NOW) => new Date(from.getTime() + minutes * 60_000);

/** Номера с кодом 00 не существуют. */
export const newPhone = () => `+99800${randomInt(2_000_000, 9_999_999)}`;

export const fails = (work: Promise<unknown>, code: BookingErrorCode) => expect(work).rejects.toMatchObject({ name: "BookingError", code });

/** Тесты никогда не идут в рабочую базу. */
export function requireTestDatabase() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || url === process.env.DATABASE_URL) throw new Error("Для тестов нужна отдельная база: TEST_DATABASE_URL в .env.local");
  return url;
}

/** Свой мастер, услуга и клиент для каждого файла тестов: файлы идут параллельно и не мешают друг другу. */
export async function createFixture() {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: requireTestDatabase(), max: 5 }) });
  const mark = `test-${randomUUID()}`;
  const phones = [newPhone()];
  const phone = phones[0] ?? "";

  const barber = (slug: string) =>
    db.barber.create({
      data: {
        slug, name: "Тест", nameDative: "Тесту", grade: "Барбер", headline: "", experienceFrom: 2020, bio: "", approach: "", tags: [], photoUrl: "/",
        // Каждый день 10:00–20:00, обед 14:00–15:00.
        schedule: { create: Array.from({ length: 7 }, (_, weekday) => ({ weekday, startMin: 600, endMin: 1200, breakStart: 840, breakEnd: 900 })) },
      },
    });
  const [main, other, category, client] = await Promise.all([
    barber(`${mark}-1`),
    barber(`${mark}-2`),
    db.serviceCategory.create({ data: { name: mark } }),
    db.client.create({ data: { name: "Тест", phone } }),
  ]);
  const service = await db.service.create({
    data: {
      categoryId: category.id, slug: mark, name: "Тест", description: "", durationMin: 60, price: 15_000_000,
      barbers: { create: [{ barberId: main.id }, { barberId: other.id, priceOverride: 20_000_000, durationOverride: 45 }] },
    },
  });
  const barberIds = [main.id, other.id];

  return {
    db,
    barberId: main.id,
    otherBarberId: other.id,
    barberSlug: main.slug,
    otherBarberSlug: other.slug,
    serviceSlug: service.slug,
    serviceId: service.id,
    clientId: client.id,
    phone,
    /** Все номера, которые появились в тестах. */
    phones,
    /** Номер нового клиента, который удалится после тестов. */
    guestPhone() {
      const value = newPhone();
      phones.push(value);
      return value;
    },
    book(time: string, change: Partial<CreateBookingInput> = {}, now = NOW) {
      return createBooking(db, { idempotencyKey: randomUUID(), barberId: main.id, serviceId: service.id, startsAt: at(time), client: { id: client.id }, source: "SITE", paymentMode: "ON_SITE", ...change }, now);
    },
    async clear() {
      await db.booking.deleteMany({ where: { barberId: { in: barberIds } } });
      await db.scheduleException.deleteMany({ where: { barberId: { in: barberIds } } });
    },
    async destroy() {
      await this.clear();
      await db.client.deleteMany({ where: { phone: { in: phones } } });
      await db.service.delete({ where: { id: service.id } });
      await db.serviceCategory.delete({ where: { id: category.id } });
      await db.barber.deleteMany({ where: { id: { in: barberIds } } });
      await db.$disconnect();
    },
  };
}

export type Fixture = Awaited<ReturnType<typeof createFixture>>;
