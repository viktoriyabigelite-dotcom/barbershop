import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cancelBooking, rescheduleBooking, type Actor } from "@/server/booking/service";
import { at, createFixture, fails, later, NOW, type Fixture } from "./fixture";

let t: Fixture;
let client: Actor;
const admin: Actor = { role: "ADMIN" };
beforeAll(async () => {
  t = await createFixture();
  client = { role: "CLIENT", clientId: t.clientId };
});
beforeEach(() => t.clear());
afterAll(() => t?.destroy());

const move = (bookingId: string, time: string, actor: Actor = client, now = NOW) => rescheduleBooking(t.db, { bookingId, startsAt: at(time), actor }, now);
const cancel = (bookingId: string, actor: Actor = client, now = NOW, reason?: string) => cancelBooking(t.db, { bookingId, actor, reason }, now);
const saved = (id: string) => t.db.booking.findUniqueOrThrow({ where: { id } });

describe("перенос", () => {
  it("меняет время той же записи, сбрасывает подтверждение и освобождает старое время", async () => {
    const booking = await t.book("11:00");
    await t.db.booking.update({ where: { id: booking.id }, data: { clientConfirmedAt: NOW } });
    expect(await move(booking.id, "16:00")).toMatchObject({ id: booking.id, startsAt: at("16:00"), endsAt: at("17:00"), revision: 1, clientConfirmedAt: null, linkToken: booking.linkToken });
    await t.book("11:00");
  });

  it("разрешает сдвиг, который пересекается со своим же старым временем", async () => {
    const booking = await t.book("11:00");
    expect((await move(booking.id, "11:15")).startsAt).toEqual(at("11:15"));
  });

  it("повторное нажатие не увеличивает revision", async () => {
    const booking = await t.book("11:00");
    await move(booking.id, "16:00");
    expect((await move(booking.id, "16:00")).revision).toBe(1);
  });

  it("на занятое время не переносит, старое остаётся за клиентом", async () => {
    const booking = await t.book("11:00");
    await t.book("16:00");
    await fails(move(booking.id, "16:30"), "SLOT_TAKEN");
    expect(await saved(booking.id)).toMatchObject({ startsAt: at("11:00"), status: "CONFIRMED", revision: 0 });
    await fails(t.book("11:00"), "SLOT_TAKEN");
  });

  it("сохраняет длительность и цену, даже если прайс изменился", async () => {
    const booking = await t.book("11:00");
    const link = { barberId_serviceId: { barberId: t.barberId, serviceId: t.serviceId } };
    await t.db.barberService.update({ where: link, data: { priceOverride: 1, durationOverride: 30 } });
    try {
      expect(await move(booking.id, "16:00")).toMatchObject({ durationMin: 60, priceAmount: 15_000_000, endsAt: at("17:00") });
    } finally {
      await t.db.barberService.update({ where: link, data: { priceOverride: null, durationOverride: null } });
    }
  });
});

describe("отмена", () => {
  it("освобождает время и запоминает, кто отменил", async () => {
    const booking = await t.book("11:00");
    expect(await cancel(booking.id, client, NOW, " Заболел ")).toMatchObject({ status: "CANCELLED", cancelledBy: "CLIENT", cancelReason: "Заболел" });
    await t.book("11:00");
  });

  it("повторная отмена ничего не меняет", async () => {
    const booking = await t.book("11:00");
    const first = await cancel(booking.id);
    expect(await cancel(booking.id, admin)).toEqual(first);
  });
});

describe("права и сроки", () => {
  it("клиенту нельзя меньше чем за 2 часа, ровно за 2 часа можно", async () => {
    const booking = await t.book("16:00");
    const late = new Date(at("14:00").getTime() + 1);
    await fails(move(booking.id, "18:00", client, late), "TOO_LATE");
    await fails(cancel(booking.id, client, late), "TOO_LATE");
    expect((await cancel(booking.id, client, at("14:00"))).status).toBe("CANCELLED");
  });

  it("администратора и мастера срок не ограничивает", async () => {
    const booking = await t.book("16:00");
    const late = at("15:30");
    expect((await move(booking.id, "18:00", admin, late)).startsAt).toEqual(at("18:00"));
    expect(await cancel(booking.id, { role: "BARBER", barberId: t.barberId }, late)).toMatchObject({ status: "CANCELLED", cancelledBy: "BARBER" });
  });

  it("чужую запись изменить нельзя", async () => {
    const booking = await t.book("11:00");
    for (const actor of [{ role: "CLIENT", clientId: randomUUID() }, { role: "BARBER", barberId: t.otherBarberId }] satisfies Actor[]) {
      await fails(move(booking.id, "16:00", actor), "FORBIDDEN");
      await fails(cancel(booking.id, actor), "FORBIDDEN");
    }
    await fails(cancel(randomUUID(), admin), "NOT_FOUND");
    expect(await saved(booking.id)).toMatchObject({ status: "CONFIRMED", startsAt: at("11:00") });
  });

  it("отменённую и просроченную запись изменить нельзя", async () => {
    const cancelled = await t.book("11:00");
    await cancel(cancelled.id);
    await fails(move(cancelled.id, "16:00"), "NOT_ACTIVE");
    const held = await t.book("12:00", { paymentMode: "ONLINE" });
    await fails(move(held.id, "16:00", client, later(15)), "NOT_ACTIVE");
    await fails(cancel(held.id, client, later(15)), "NOT_ACTIVE");
  });
});
