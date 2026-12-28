import type { PrismaClient } from "@/generated/prisma/client";
import { shopNow } from "@/lib/time";
import { BookingError } from "./booking/errors";

/** Открытый каталог: только поля, которые можно показать любому посетителю. Цены в тийинах. */
const REVIEWS_LIMIT = 30;

const SERVICE_ORDER = [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }] as const;
const BARBER_CARD = { id: true, slug: true, name: true, nameDative: true, grade: true, headline: true, experienceFrom: true, tags: true, photoUrl: true } as const;

type Card = { id: string; experienceFrom: number };
type Ratings = Map<string, { average: number; count: number }>;

/** Внутренний id наружу не уходит, вместо года начала работы отдаётся стаж. */
function toCard<T extends Card>({ id, experienceFrom, ...card }: T, ratings: Ratings) {
  return { ...card, experienceYears: Number(shopNow().date.slice(0, 4)) - experienceFrom, rating: ratings.get(id) ?? null };
}

async function loadRatings(db: PrismaClient, barberIds: string[]): Promise<Ratings> {
  const rows = await db.review.groupBy({ by: ["barberId"], where: { barberId: { in: barberIds }, isPublished: true }, _avg: { rating: true }, _count: true });
  return new Map(rows.map((row) => [row.barberId, { average: Math.round((row._avg.rating ?? 0) * 10) / 10, count: row._count }]));
}

export async function listServices(db: PrismaClient) {
  const services = await db.service.findMany({
    where: { isActive: true, barbers: { some: { barber: { isActive: true } } } },
    orderBy: [...SERVICE_ORDER],
    select: {
      slug: true, name: true, description: true, durationMin: true, price: true, imageUrl: true, imageAlt: true,
      category: { select: { name: true } },
      barbers: { where: { barber: { isActive: true } }, select: { priceOverride: true, durationOverride: true, barber: { select: { slug: true } } } },
    },
  });
  return services.map(({ category, barbers, ...service }) => {
    const offers = barbers.map((offer) => ({ barber: offer.barber.slug, price: offer.priceOverride ?? service.price, durationMin: offer.durationOverride ?? service.durationMin }));
    return { ...service, category: category.name, minPrice: Math.min(...offers.map((offer) => offer.price)), offers };
  });
}

export async function listBarbers(db: PrismaClient) {
  const barbers = await db.barber.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: BARBER_CARD });
  const ratings = await loadRatings(db, barbers.map((barber) => barber.id));
  return barbers.map((barber) => toCard(barber, ratings));
}

/** Свежие опубликованные отзывы с текстом о работающих мастерах. */
export async function listReviews(db: PrismaClient, limit: number) {
  const reviews = await db.review.findMany({
    where: { isPublished: true, text: { not: null }, barber: { isActive: true } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { rating: true, text: true, createdAt: true, barber: { select: { name: true } }, booking: { select: { client: { select: { name: true } } } } },
  });
  return reviews.map(({ booking, barber, createdAt, ...review }) => ({ ...review, createdAt: createdAt.toISOString(), barber: barber.name, author: booking.client.name }));
}

export async function getBarber(db: PrismaClient, slug: string) {
  const barber = await db.barber.findUnique({
    where: { slug, isActive: true },
    select: {
      ...BARBER_CARD,
      bio: true,
      approach: true,
      portfolio: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
      services: {
        where: { service: { isActive: true } },
        orderBy: SERVICE_ORDER.map((service) => ({ service })),
        select: { priceOverride: true, durationOverride: true, service: { select: { slug: true, name: true, price: true, durationMin: true } } },
      },
      reviews: {
        where: { isPublished: true, text: { not: null } },
        orderBy: { createdAt: "desc" },
        take: REVIEWS_LIMIT,
        select: { rating: true, text: true, adminReply: true, createdAt: true, booking: { select: { client: { select: { name: true } } } } },
      },
    },
  });
  if (!barber) throw new BookingError("NOT_FOUND", "Мастер не найден");
  const ratings = await loadRatings(db, [barber.id]);
  return {
    ...toCard(barber, ratings),
    services: barber.services.map(({ service, priceOverride, durationOverride }) => ({ ...service, price: priceOverride ?? service.price, durationMin: durationOverride ?? service.durationMin })),
    reviews: barber.reviews.map(({ booking, createdAt, ...review }) => ({ ...review, createdAt: createdAt.toISOString(), author: booking.client.name })),
  };
}
