import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { shopInstant } from "@/lib/time";

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString || connectionString === process.env.DATABASE_URL) throw new Error("Для тестов нужна отдельная база: TEST_DATABASE_URL в .env.local");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const mark = `test-${randomUUID()}`;
const ids = { barber: "", other: "", service: "", category: "", client: "" };

function booking(from: number, to: number, change: Partial<Prisma.BookingUncheckedCreateInput> = {}) {
  const data: Prisma.BookingUncheckedCreateInput = {
    idempotencyKey: randomUUID(),
    linkToken: randomUUID(),
    barberId: ids.barber,
    serviceId: ids.service,
    clientId: ids.client,
    startsAt: shopInstant("2030-01-15", from),
    endsAt: shopInstant("2030-01-15", to),
    durationMin: to - from,
    status: "CONFIRMED",
    source: "SITE",
    paymentMode: "ON_SITE",
    priceAmount: 15_000_000,
    ...change,
  };
  return db.booking.create({ data });
}

const clear = () => db.booking.deleteMany({ where: { serviceId: ids.service } });

beforeAll(async () => {
  const barber = (slug: string) =>
    db.barber.create({ data: { slug, name: "Тест", nameDative: "Тесту", grade: "Барбер", headline: "", experienceFrom: 2020, bio: "", approach: "", tags: [], photoUrl: "/", isActive: false } });
  ids.barber = (await barber(`${mark}-1`)).id;
  ids.other = (await barber(`${mark}-2`)).id;
  ids.category = (await db.serviceCategory.create({ data: { name: mark } })).id;
  ids.service = (await db.service.create({ data: { categoryId: ids.category, slug: mark, name: "Тест", description: "", durationMin: 60, price: 15_000_000, isActive: false } })).id;
  ids.client = (await db.client.create({ data: { name: "Тест" } })).id;
});

afterAll(async () => {
  await clear();
  await db.client.deleteMany({ where: { id: ids.client } });
  await db.service.deleteMany({ where: { slug: mark } });
  await db.serviceCategory.deleteMany({ where: { name: mark } });
  await db.barber.deleteMany({ where: { slug: { startsWith: mark } } });
  await db.$disconnect();
});

describe("двойная запись", () => {
  it("отклоняет пересечение у одного мастера", async () => {
    await clear();
    await booking(600, 660);
    for (const [from, to] of [[600, 660], [630, 690], [570, 615], [615, 645], [540, 720]] as const) {
      await expect(booking(from, to)).rejects.toThrow("booking_no_overlap");
    }
  });

  it("разрешает записи встык и у другого мастера", async () => {
    await clear();
    await booking(600, 660);
    await booking(660, 720);
    await booking(540, 600);
    await booking(600, 660, { barberId: ids.other });
    expect(await db.booking.count({ where: { serviceId: ids.service } })).toBe(4);
  });

  it("неоплаченная бронь держит время, отменённая и просроченная освобождают", async () => {
    await clear();
    const held = await booking(600, 660, { status: "PENDING", paymentMode: "ONLINE", holdExpiresAt: new Date(Date.now() + 900_000) });
    await expect(booking(600, 660)).rejects.toThrow("booking_no_overlap");
    await db.booking.update({ where: { id: held.id }, data: { status: "EXPIRED" } });
    const confirmed = await booking(600, 660);
    await db.booking.update({ where: { id: confirmed.id }, data: { status: "CANCELLED" } });
    await booking(600, 660);
  });

  it("не даёт перенести запись на занятое время, старое время остаётся", async () => {
    await clear();
    await booking(600, 660);
    const second = await booking(720, 780);
    const move = db.booking.update({ where: { id: second.id }, data: { startsAt: shopInstant("2030-01-15", 630), endsAt: shopInstant("2030-01-15", 690) } });
    await expect(move).rejects.toThrow("booking_no_overlap");
    expect((await db.booking.findUniqueOrThrow({ where: { id: second.id } })).startsAt).toEqual(second.startsAt);
  });

  it("из десяти одновременных запросов проходит один", async () => {
    await clear();
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => booking(600, 660)));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  });
});

describe("проверки значений", () => {
  it("отклоняет неверные записи", async () => {
    await clear();
    await expect(booking(660, 600)).rejects.toThrow("booking_time_valid");
    await expect(booking(600, 660, { durationMin: 30 })).rejects.toThrow("booking_time_valid");
    await expect(booking(600, 660, { status: "PENDING" })).rejects.toThrow("booking_hold_valid");
    await expect(booking(600, 660, { priceAmount: -1 })).rejects.toThrow("booking_price_valid");
  });

  it("отклоняет неверные график, телефон и оценку", async () => {
    const barberId = ids.barber;
    await expect(db.workSchedule.create({ data: { barberId, weekday: 7, startMin: 600, endMin: 1200 } })).rejects.toThrow("schedule_weekday_valid");
    await expect(db.workSchedule.create({ data: { barberId, weekday: 1, startMin: 600, endMin: 1200, breakStart: 840 } })).rejects.toThrow("schedule_break_valid");
    await expect(db.scheduleException.create({ data: { barberId, type: "CUSTOM_HOURS", dateFrom: new Date("2030-01-15"), dateTo: new Date("2030-01-15") } })).rejects.toThrow("exception_hours_valid");
    await expect(db.client.create({ data: { name: "Тест", phone: "90 123" } })).rejects.toThrow("client_phone_valid");
    const visit = await booking(900, 960);
    await expect(db.review.create({ data: { bookingId: visit.id, barberId, rating: 6 } })).rejects.toThrow("review_rating_valid");
  });
});
