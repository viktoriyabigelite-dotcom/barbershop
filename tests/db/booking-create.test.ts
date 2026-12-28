import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rescheduleBooking } from "@/server/booking/service";
import { at, createFixture, DAY, fails, later, NOW, type Fixture } from "./fixture";

let t: Fixture;
beforeAll(async () => {
  t = await createFixture();
});
beforeEach(() => t.clear());
afterAll(() => t?.destroy());

const count = () => t.db.booking.count({ where: { barberId: { in: [t.barberId, t.otherBarberId] } } });

describe("создание записи", () => {
  it("с оплатой на месте сразу подтверждена, цена и длительность сохранены", async () => {
    const booking = await t.book("11:00");
    expect(booking).toMatchObject({ status: "CONFIRMED", holdExpiresAt: null, durationMin: 60, priceAmount: 15_000_000, revision: 0, startsAt: at("11:00"), endsAt: at("12:00") });
    expect(booking.linkToken).toHaveLength(32);
  });

  it("берёт цену и длительность мастера, если они отличаются от прайса", async () => {
    expect(await t.book("11:00", { barberId: t.otherBarberId })).toMatchObject({ durationMin: 45, priceAmount: 20_000_000, endsAt: at("11:45") });
  });

  it("не пускает на занятое время, в обед и мимо шага 15 минут", async () => {
    await t.book("11:00");
    for (const time of ["11:00", "10:15", "11:45", "13:30", "14:00", "16:05"]) await fails(t.book(time), "SLOT_TAKEN");
    expect(await count()).toBe(1);
  });

  it("не пускает в отпуск", async () => {
    await t.db.scheduleException.create({ data: { barberId: t.barberId, type: "VACATION", status: "APPROVED", dateFrom: new Date(DAY), dateTo: new Date(DAY) } });
    await fails(t.book("11:00"), "BARBER_UNAVAILABLE");
  });

  it("клиенту нужен запас 30 минут, администратору нет", async () => {
    const now = at("10:45");
    await fails(t.book("11:00", {}, now), "SLOT_TAKEN");
    expect((await t.book("11:00", { source: "ADMIN" }, now)).source).toBe("ADMIN");
  });

  it("отклоняет чужую услугу, плохой телефон и онлайн-оплату из админки", async () => {
    await fails(t.book("11:00", { serviceId: randomUUID() }), "VALIDATION");
    await fails(t.book("11:00", { client: { name: "Гость", phone: "90 123" } }), "VALIDATION");
    await fails(t.book("11:00", { client: { name: " ", phone: t.phone } }), "VALIDATION");
    await fails(t.book("11:00", { source: "ADMIN", paymentMode: "ONLINE" }), "VALIDATION");
    expect(await count()).toBe(0);
  });

  it("находит клиента по телефону и не меняет его имя, нового создаёт", async () => {
    const known = await t.book("11:00", { client: { name: "Другое имя", phone: t.phone } });
    expect(known.clientId).toBe(t.clientId);
    expect((await t.db.client.findUniqueOrThrow({ where: { id: t.clientId } })).name).toBe("Тест");
    const guest = await t.book("12:00", { client: { name: " Гость ", phone: t.guestPhone() } });
    expect((await t.db.client.findUniqueOrThrow({ where: { id: guest.clientId } })).name).toBe("Гость");
  });
});

describe("удержание 15 минут", () => {
  it("держит время до срока, затем освобождает без cron", async () => {
    const held = await t.book("11:00", { paymentMode: "ONLINE" });
    expect(held).toMatchObject({ status: "PENDING", holdExpiresAt: later(15) });
    await fails(t.book("11:00", {}, new Date(later(15).getTime() - 1)), "SLOT_TAKEN");
    expect((await t.book("11:00", {}, later(15))).status).toBe("CONFIRMED");
    expect((await t.db.booking.findUniqueOrThrow({ where: { id: held.id } })).status).toBe("EXPIRED");
  });
});

describe("Idempotency-Key", () => {
  it("повтор возвращает ту же запись, даже после переноса", async () => {
    const idempotencyKey = randomUUID();
    const first = await t.book("11:00", { idempotencyKey });
    expect(await t.book("11:00", { idempotencyKey })).toEqual(first);
    await rescheduleBooking(t.db, { bookingId: first.id, startsAt: at("16:00"), actor: { role: "ADMIN" } }, NOW);
    expect(await t.book("11:00", { idempotencyKey })).toMatchObject({ id: first.id, startsAt: at("16:00") });
    expect(await count()).toBe(1);
  });

  it("одновременные повторы создают одну запись", async () => {
    const idempotencyKey = randomUUID();
    const results = await Promise.all(Array.from({ length: 4 }, () => t.book("11:00", { idempotencyKey })));
    expect(new Set(results.map((booking) => booking.id)).size).toBe(1);
    expect(await count()).toBe(1);
  });

  it("тот же ключ с другими данными отклоняется", async () => {
    const idempotencyKey = randomUUID();
    await t.book("11:00", { idempotencyKey });
    await fails(t.book("12:00", { idempotencyKey }), "VALIDATION");
    await fails(t.book("11:00", { idempotencyKey, barberId: t.otherBarberId }), "VALIDATION");
    await fails(t.book("11:00", { idempotencyKey, client: { name: "Гость", phone: t.guestPhone() } }), "VALIDATION");
    expect(await count()).toBe(1);
  });
});

describe("одновременные запросы", () => {
  it("на одно время проходит один, остальные получают SLOT_TAKEN", async () => {
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => t.book("11:00")));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    for (const result of results) if (result.status === "rejected") expect(result.reason).toMatchObject({ code: "SLOT_TAKEN" });
  });

  it("запись в обход блокировки ловит сама база", async () => {
    let attempt: Promise<unknown> = Promise.resolve();
    await t.db.$transaction(
      async (tx) => {
        await tx.booking.create({
          data: {
            idempotencyKey: randomUUID(), linkToken: randomUUID(), barberId: t.barberId, serviceId: t.serviceId, clientId: t.clientId,
            startsAt: at("11:00"), endsAt: at("12:00"), durationMin: 60, priceAmount: 0, status: "CONFIRMED", source: "ADMIN", paymentMode: "ON_SITE",
          },
        });
        // Эта запись ещё не видна другим, поэтому createBooking дойдёт до вставки и будет ждать.
        attempt = fails(t.book("11:00"), "SLOT_TAKEN");
        await new Promise((resolve) => setTimeout(resolve, 2_500));
      },
      { timeout: 15_000 },
    );
    await attempt;
    expect(await count()).toBe(1);
  });
});
