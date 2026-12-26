import { randomBytes } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { closingMinutes, OPENING_MINUTES } from "../src/config/site";
import { barbers, reviews, serviceCategories, services } from "../src/data/demo";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { addDays, shopInstant, shopNow, weekday } from "../src/lib/time";

/**
 * Заполняет пустую базу демонстрационными данными. Непустую базу не трогает.
 * Клиенты вымышлены, номера с кодом 00 не существуют.
 */
const PAST_DAYS = 60;
const FUTURE_DAYS = 14;
const LUNCH = { start: 14 * 60, end: 15 * 60 };
const NAMES = ["Санжар", "Илья", "Бекзод", "Артём", "Жасур", "Денис", "Камрон", "Азиз", "Отабек", "Максим", "Шерзод", "Руслан", "Улугбек", "Никита", "Фаррух", "Олег", "Жахонгир", "Павел", "Сардор", "Антон", "Дильшод", "Роман", "Элдор", "Кирилл", "Бобур", "Глеб", "Ислом", "Марат", "Нодир", "Тимофей"];

const tiyin = (sum: number) => sum * 100;
const token = () => randomBytes(24).toString("base64url");
const day = (date: string) => new Date(`${date}T00:00:00Z`);

/** Повторяемые случайные числа: расписание одинаковое при каждом заполнении в один и тот же день. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
const random = createRandom(2026);
const pick = <T>(items: readonly T[]): T => {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("Пустой список");
  return item;
};

async function seed(tx: Prisma.TransactionClient, admin: { login: string; passwordHash: string }) {
  const now = shopNow();
  const thisYear = Number(now.date.slice(0, 4));

  await tx.user.create({ data: { ...admin, role: "ADMIN" } });

  const categories = await tx.serviceCategory.createManyAndReturn({ data: serviceCategories.map((name, sortOrder) => ({ name, sortOrder })) });
  const categoryId = new Map(categories.map((category) => [category.name, category.id]));
  const savedServices = await tx.service.createManyAndReturn({
    data: services.map((service, sortOrder) => ({
      categoryId: categoryId.get(service.category) ?? "",
      slug: service.slug,
      name: service.name,
      description: service.text,
      durationMin: service.minutes,
      price: tiyin(service.price),
      imageUrl: service.image,
      imageAlt: service.alt,
      sortOrder,
    })),
  });
  const savedBarbers = await tx.barber.createManyAndReturn({
    data: barbers.map((barber, sortOrder) => ({
      slug: barber.slug,
      name: barber.name,
      nameDative: barber.nameTo,
      grade: barber.grade,
      headline: barber.note,
      experienceFrom: thisYear - parseInt(barber.years, 10),
      bio: barber.bio,
      approach: barber.approach,
      tags: barber.tags,
      photoUrl: barber.image,
      sortOrder,
    })),
  });
  const team = barbers.map((demo) => {
    const saved = savedBarbers.find((barber) => barber.slug === demo.slug);
    if (!saved) throw new Error(`Мастер ${demo.slug} не сохранён`);
    const offers = savedServices.filter((service) => service.slug in demo.services).map((service) => ({ service, override: demo.services[service.slug] ?? null }));
    return { id: saved.id, demo, offers };
  });

  await tx.portfolioImage.createMany({ data: team.flatMap(({ id, demo }) => demo.works.map((work, sortOrder) => ({ barberId: id, url: work.image, alt: work.alt, sortOrder }))) });
  await tx.barberService.createMany({
    data: team.flatMap(({ id, offers }) => offers.map(({ service, override }) => ({ barberId: id, serviceId: service.id, priceOverride: override === null ? null : tiyin(override) }))),
  });
  await tx.workSchedule.createMany({
    data: team.flatMap(({ id, demo }) =>
      Array.from({ length: 7 }, (_, weekdayIndex) => ({
        barberId: id,
        weekday: weekdayIndex,
        isWorking: !demo.daysOff.includes(weekdayIndex),
        startMin: OPENING_MINUTES,
        endMin: closingMinutes(weekdayIndex),
        breakStart: LUNCH.start,
        breakEnd: LUNCH.end,
      })),
    ),
  });

  const vacation = { slug: "aslan", from: addDays(now.date, 9), to: addDays(now.date, 12) };
  await tx.scheduleException.createMany({
    data: team.flatMap(({ id, demo }): Prisma.ScheduleExceptionCreateManyInput[] => {
      if (demo.slug === vacation.slug) return [{ barberId: id, type: "VACATION", dateFrom: day(vacation.from), dateTo: day(vacation.to), status: "APPROVED" }];
      if (demo.slug === "rustam") return [{ barberId: id, type: "DAY_OFF", dateFrom: day(addDays(now.date, 20)), dateTo: day(addDays(now.date, 20)), comment: "Семейный праздник" }];
      return [];
    }),
  });

  const clients = await tx.client.createManyAndReturn({ data: NAMES.map((name, index) => ({ name, phone: `+99800${String(1000001 + index * 7)}` })) });

  const bookings: (Prisma.BookingCreateManyInput & { id: string })[] = [];
  const payments: Prisma.PaymentCreateManyInput[] = [];
  const moment = Date.now();
  for (const { id: barberId, demo, offers } of team) {
    for (let offset = -PAST_DAYS; offset < FUTURE_DAYS; offset++) {
      const date = addDays(now.date, offset);
      if (demo.daysOff.includes(weekday(date))) continue;
      if (demo.slug === vacation.slug && date >= vacation.from && date <= vacation.to) continue;
      let cursor = OPENING_MINUTES;
      while (true) {
        // Прошлые дни заполнены плотнее будущих.
        cursor += Math.floor(random() * (offset < 0 ? 5 : 12)) * 15;
        const { service, override } = pick(offers);
        const duration = service.durationMin;
        if (cursor < LUNCH.end && cursor + duration > LUNCH.start) cursor = LUNCH.end;
        if (cursor + duration > closingMinutes(weekday(date))) break;
        const startsAt = shopInstant(date, cursor);
        const endsAt = shopInstant(date, cursor + duration);
        const luck = random();
        const status = endsAt.getTime() > moment ? (luck < 0.08 ? "CANCELLED" : "CONFIRMED") : luck < 0.07 ? "CANCELLED" : luck < 0.12 ? "NO_SHOW" : "COMPLETED";
        const online = random() < 0.3;
        const amount = override === null ? service.price : tiyin(override);
        const createdAt = new Date(Math.min(startsAt.getTime() - (1 + random() * 5) * 86_400_000, moment));
        const id = crypto.randomUUID();
        bookings.push({
          id,
          idempotencyKey: `seed-${id}`,
          barberId,
          serviceId: service.id,
          clientId: pick(clients).id,
          startsAt,
          endsAt,
          status,
          source: pick(["SITE", "SITE", "BOT", "MINI_APP", "ADMIN"] as const),
          paymentMode: online ? "ONLINE" : "ON_SITE",
          priceAmount: amount,
          durationMin: duration,
          linkToken: token(),
          cancelledBy: status === "CANCELLED" ? "CLIENT" : null,
          createdAt,
        });
        if (online) {
          const refunded = status === "CANCELLED";
          payments.push({ bookingId: id, status: refunded ? "REFUNDED" : "PAID", amount, invoicePayload: token(), paidAt: createdAt, refundNote: refunded ? "Демонстрационный возврат" : null, createdAt });
        }
        cursor += duration;
      }
    }
  }

  // Отзывы с сайта получают завершённые визиты своих мастеров, автор отзыва становится клиентом визита.
  const savedReviews: Prisma.ReviewCreateManyInput[] = [];
  for (const { id: barberId, demo } of team) {
    const visits = bookings.filter((booking) => booking.barberId === barberId && booking.status === "COMPLETED").reverse();
    const written = reviews.filter((review) => review.barber === demo.slug);
    visits.slice(0, written.length + 18).forEach((visit, index) => {
      const review = written[index];
      const author = review && clients.find((client) => client.name === review.author);
      if (review && !author) throw new Error(`Нет клиента ${review.author}`);
      if (author) visit.clientId = author.id;
      const rating = review?.rating ?? (demo.rating === "5,0" || index % 9 !== 0 ? 5 : 4);
      savedReviews.push({ bookingId: visit.id, barberId, rating, text: review?.text, isPublished: true, createdAt: new Date(Math.min(new Date(visit.endsAt).getTime() + 1_800_000, moment)) });
    });
  }

  await tx.booking.createMany({ data: bookings });
  await tx.payment.createMany({ data: payments });
  await tx.review.createMany({ data: savedReviews });
  return { мастера: team.length, услуги: savedServices.length, клиенты: clients.length, записи: bookings.length, платежи: payments.length, отзывы: savedReviews.length };
}

async function main() {
  const isTest = process.env.DB_TARGET === "test";
  const connectionString = isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
  const { ADMIN_LOGIN: login, ADMIN_PASSWORD: password } = process.env;
  if (!connectionString) throw new Error("Не задан адрес базы в .env.local");
  if (!login || !password || password.length < 12) throw new Error("Задайте ADMIN_LOGIN и ADMIN_PASSWORD (от 12 символов) в .env.local");

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    if ((await db.user.count()) + (await db.barber.count()) + (await db.booking.count()) > 0) {
      console.log("В базе уже есть данные, ничего не изменено.");
      return;
    }
    const passwordHash = await hash(password);
    // Всё одной транзакцией: при ошибке база остаётся пустой.
    const result = await db.$transaction((tx) => seed(tx, { login, passwordHash }), { timeout: 60_000, maxWait: 10_000 });
    console.log(isTest ? "Тестовая база заполнена:" : "База заполнена:", result);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
