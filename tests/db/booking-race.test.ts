import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { addDays, shopNow } from "@/lib/time";
import { createFixture, type Fixture } from "./fixture";

/** Критерий приёмки №1 (prd.md): 20 разных клиентов одновременно жмут «Записаться» на одно время. */
const holder = vi.hoisted(() => ({ db: undefined as PrismaClient | undefined }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { POST } from "@/app/api/bookings/route";

const REQUESTS = 20;
const DATE = addDays(shopNow().date, 3);
const mark = `test-${randomUUID()}`;

let t: Fixture;
beforeAll(async () => {
  t = await createFixture();
  holder.db = t.db;
});
afterAll(async () => {
  if (!t) return;
  await t.db.rateLimit.deleteMany({ where: { OR: [{ key: { contains: mark } }, { key: { in: t.phones.map((phone) => `booking:phone:${phone}`) } }] } });
  await t.destroy();
});

it("из 20 одновременных запросов на одно время проходит один, остальные получают 409", { timeout: 60_000 }, async () => {
  const requests = Array.from({ length: REQUESTS }, (_, index) => {
    const body = JSON.stringify({ barber: t.barberSlug, service: t.serviceSlug, date: DATE, time: "11:00", name: `Гость ${index}`, phone: t.guestPhone(), paymentMode: index % 2 ? "ONLINE" : "ON_SITE" });
    return new Request("http://localhost/api/bookings", { method: "POST", headers: { "Idempotency-Key": randomUUID(), "X-Forwarded-For": `${mark}-${index}` }, body });
  });
  const responses = await Promise.all(requests.map((request) => POST(request, undefined)));

  const statuses = responses.map((response) => response.status).sort();
  expect(statuses).toEqual([201, ...Array<number>(REQUESTS - 1).fill(409)]);
  for (const response of responses.filter(({ status }) => status === 409)) {
    const { error } = await response.json();
    expect(error).toMatchObject({ code: "SLOT_TAKEN", details: { nextAvailable: DATE } });
    expect(error.details.times).not.toContain("11:00");
  }
  expect(await t.db.booking.count({ where: { barberId: t.barberId } })).toBe(1);
  // Проигравшие не оставляют после себя карточек клиентов.
  expect(await t.db.client.count({ where: { phone: { in: t.phones } } })).toBe(2);
});
