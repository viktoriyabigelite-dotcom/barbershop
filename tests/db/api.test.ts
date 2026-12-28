import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { addDays, shopInstant, shopNow } from "@/lib/time";
import { listReviews } from "@/server/catalog";
import { createFixture, type Fixture } from "./fixture";

/** Маршруты берут базу из getDb. Здесь она подменена тестовой, рабочая не участвует. */
const holder = vi.hoisted(() => ({ db: undefined as PrismaClient | undefined }));
vi.mock("@/server/db", () => ({
  getDb: () => {
    if (!holder.db) throw new Error("Тестовая база не подключена");
    return holder.db;
  },
}));

import { GET as getBarber } from "@/app/api/barbers/[slug]/route";
import { GET as getBarbers } from "@/app/api/barbers/route";
import { POST } from "@/app/api/bookings/route";
import { GET as getServices } from "@/app/api/services/route";
import { GET as getNearest } from "@/app/api/slots/nearest/route";
import { GET as getSlots } from "@/app/api/slots/route";

/** Маршруты живут по настоящим часам, поэтому берём день внутри 30 дней. */
const DATE = addDays(shopNow().date, 3);
const NEXT = addDays(DATE, 1);
const mark = `test-${randomUUID()}`;

let t: Fixture;
beforeAll(async () => {
  t = await createFixture();
  holder.db = t.db;
});
beforeEach(() => t.clear());
afterAll(async () => {
  if (!t) return;
  await t.db.rateLimit.deleteMany({ where: { OR: [{ key: { contains: mark } }, { key: { in: t.phones.map((phone) => `booking:phone:${phone}`) } }] } });
  await t.destroy();
});

const get = (path: string) => new Request(`http://localhost${path}`);
const slots = (query: Record<string, string> = {}) => getSlots(get(`/api/slots?${new URLSearchParams({ barber: t.barberSlug, service: t.serviceSlug, from: DATE, ...query })}`), undefined);

function post(change: Record<string, unknown> = {}, { key = randomUUID() as string, ip = randomUUID() as string, body }: { key?: string; ip?: string; body?: string } = {}) {
  const data = { barber: t.barberSlug, service: t.serviceSlug, date: DATE, time: "11:00", name: "Гость", phone: t.phone, paymentMode: "ON_SITE", ...change };
  return POST(new Request("http://localhost/api/bookings", { method: "POST", headers: { "Idempotency-Key": key, "X-Forwarded-For": `${mark}-${ip}` }, body: body ?? JSON.stringify(data) }), undefined);
}

describe("каталог", () => {
  it("услуги: цена, минимальная цена и мастера", async () => {
    const { services } = await (await getServices(get("/api/services"), undefined)).json();
    expect(services.find((service: { slug: string }) => service.slug === t.serviceSlug)).toMatchObject({ price: 15_000_000, minPrice: 15_000_000, durationMin: 60, offers: expect.arrayContaining([{ barber: t.barberSlug, price: 15_000_000, durationMin: 60 }, { barber: t.otherBarberSlug, price: 20_000_000, durationMin: 45 }]) });
  });

  it("мастера: карточка без внутренних данных", async () => {
    const { barbers } = await (await getBarbers(get("/api/barbers"), undefined)).json();
    const card = barbers.find((barber: { slug: string }) => barber.slug === t.barberSlug);
    expect(Object.keys(card).sort()).toEqual(["experienceYears", "grade", "headline", "name", "nameDative", "photoUrl", "rating", "slug", "tags"]);
  });

  it("профиль мастера: его цена и длительность, опубликованные отзывы без телефона", async () => {
    const visit = await t.book("11:00", { barberId: t.otherBarberId });
    const hidden = await t.book("12:00", { barberId: t.otherBarberId });
    await t.db.review.createMany({
      data: [
        { bookingId: visit.id, barberId: t.otherBarberId, rating: 4, text: "Хорошо", isPublished: true },
        { bookingId: hidden.id, barberId: t.otherBarberId, rating: 1, text: "Не проверен", isPublished: false },
      ],
    });
    const response = await getBarber(get("/"), { params: Promise.resolve({ slug: t.otherBarberSlug }) });
    const text = await response.text();
    const { barber } = JSON.parse(text);
    expect(barber).toMatchObject({ rating: { average: 4, count: 1 }, services: [{ slug: t.serviceSlug, price: 20_000_000, durationMin: 45 }], reviews: [{ author: "Тест", text: "Хорошо", rating: 4 }] });
    expect(text).not.toContain(t.phone);
    expect(text).not.toContain(t.otherBarberId);
    const latest = (await listReviews(t.db, 50)).filter((review) => review.author === "Тест").map((review) => review.text);
    expect(latest).toContain("Хорошо");
    expect(latest).not.toContain("Не проверен");
  });

  it("неизвестный мастер: 404", async () => {
    const response = await getBarber(get("/"), { params: Promise.resolve({ slug: "nobody" }) });
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("свободное время", () => {
  it("отдаёт дни периода, выходной остаётся пустым", async () => {
    await t.db.scheduleException.create({ data: { barberId: t.barberId, type: "DAY_OFF", status: "APPROVED", dateFrom: new Date(NEXT), dateTo: new Date(NEXT) } });
    const response = await slots({ to: NEXT });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const { price, durationMin, days } = await response.json();
    expect({ price, durationMin }).toEqual({ price: 15_000_000, durationMin: 60 });
    expect(days.map((day: { date: string }) => day.date)).toEqual([DATE, NEXT]);
    expect(days[0].times).toContain("11:00");
    expect(days[0].times).not.toContain("14:00");
    expect(days[1]).toEqual({ date: NEXT, isWorking: false, times: [] });
    expect(days[0].isWorking).toBe(true);
  });

  it("ближайшее время: три свободных дня, выходной пропущен, длительность своя", async () => {
    await t.db.scheduleException.create({ data: { barberId: t.barberId, type: "VACATION", status: "APPROVED", dateFrom: new Date(shopNow().date), dateTo: new Date(DATE) } });
    const { barbers } = await (await getNearest(get(`/api/slots/nearest?service=${t.serviceSlug}`), undefined)).json();
    expect(barbers.map((item: { barber: string }) => item.barber).sort()).toEqual([t.barberSlug, t.otherBarberSlug].sort());
    const find = (slug: string) => barbers.find((item: { barber: string }) => item.barber === slug);
    const { days } = find(t.barberSlug);
    expect(days.map((day: { date: string }) => day.date)).toEqual([NEXT, addDays(NEXT, 1), addDays(NEXT, 2)]);
    expect([days[0].times[0], days[0].times.at(-1)]).toEqual(["10:00", "19:00"]);
    // Второму мастеру на ту же услугу хватает 45 минут, поэтому последнее начало позже.
    expect(find(t.otherBarberSlug).days[1].times.at(-1)).toBe("19:15");
    expect(JSON.stringify(barbers)).not.toContain(t.barberId);
  });

  it("ближайшее время без услуги: есть все мастера", async () => {
    const { barbers } = await (await getNearest(get("/api/slots/nearest"), undefined)).json();
    expect(barbers.map((item: { barber: string }) => item.barber)).toEqual(expect.arrayContaining([t.barberSlug, t.otherBarberSlug]));
  });

  it("неверный запрос: 422, чужая услуга: 404", async () => {
    const wrong: Record<string, string>[] = [{ from: "2026-02-30" }, { to: addDays(DATE, 31) }, { to: addDays(DATE, -1) }, { barber: "Тимур" }];
    for (const query of wrong) expect((await slots(query)).status).toBe(422);
    expect((await slots({ service: "nothing" })).status).toBe(404);
  });
});

describe("запись", () => {
  it("создаёт запись и сразу убирает время из свободного", async () => {
    const response = await post();
    expect(response.status).toBe(201);
    const { booking } = await response.json();
    expect(booking).toEqual({ status: "CONFIRMED", startsAt: shopInstant(DATE, 660).toISOString(), endsAt: shopInstant(DATE, 720).toISOString(), holdExpiresAt: null, price: 15_000_000, token: expect.any(String) });
    const { days } = await (await slots()).json();
    expect(days[0].times).not.toContain("11:00");
  });

  it("повтор с тем же ключом возвращает ту же запись", async () => {
    const key = randomUUID();
    const first = await (await post({ paymentMode: "ONLINE" }, { key })).json();
    expect(first.booking.status).toBe("PENDING");
    expect(await (await post({ paymentMode: "ONLINE" }, { key })).json()).toEqual(first);
  });

  it("занятое время: 409, свежие слоты и ближайшая дата", async () => {
    await post();
    const response = await post({ phone: t.guestPhone() });
    expect(response.status).toBe(409);
    const { error } = await response.json();
    expect(error).toMatchObject({ code: "SLOT_TAKEN", details: { date: DATE, nextAvailable: DATE } });
    expect(error.details.times).toContain("12:00");
    expect(error.details.times).not.toContain("11:00");
  });

  it("отпуск: 409 и первая дата после него", async () => {
    await t.db.scheduleException.create({ data: { barberId: t.barberId, type: "VACATION", status: "APPROVED", dateFrom: new Date(DATE), dateTo: new Date(NEXT) } });
    const response = await post();
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "BARBER_UNAVAILABLE", details: { times: [], nextAvailable: addDays(NEXT, 1) } } });
  });

  it("неверные данные: 422 со списком полей, запись не создаётся", async () => {
    const response = await post({ name: " ", phone: "90 123", time: "25:00" });
    expect(response.status).toBe(422);
    const { error } = await response.json();
    expect(error.details.fields.map((item: { field: string }) => item.field).sort()).toEqual(["name", "phone", "time"]);
    expect((await post({}, { key: "1" })).status).toBe(422);
    expect((await post({}, { body: "{" })).status).toBe(422);
    expect(await t.db.booking.count({ where: { barberId: t.barberId } })).toBe(0);
  });

  it("сбой базы: 500 без подробностей", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    holder.db = undefined;
    try {
      const response = await post();
      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain("Тестовая база");
      expect(log).toHaveBeenCalledOnce();
    } finally {
      holder.db = t.db;
      log.mockRestore();
    }
  });
});
