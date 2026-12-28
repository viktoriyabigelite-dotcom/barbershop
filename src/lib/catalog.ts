import type { getBarber, listBarbers, listReviews, listServices } from "@/server/catalog";

/** Типы и подписи каталога, общие для страниц и формы записи. Цены в тийинах. */
export type Service = Awaited<ReturnType<typeof listServices>>[number];
export type Barber = Awaited<ReturnType<typeof listBarbers>>[number];
export type Work = Awaited<ReturnType<typeof getBarber>>["portfolio"][number];
export type Review = Pick<Awaited<ReturnType<typeof listReviews>>[number], "author" | "rating" | "text" | "createdAt"> & { barber?: string };

const YEARS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "год", few: "года" };
const plural = new Intl.PluralRules("ru");

export const formatPrice = (tiyin: number) => `${(tiyin / 100).toLocaleString("ru-RU")} сум`;
export const formatYears = (years: number) => (years < 1 ? "меньше года" : `${years} ${YEARS[plural.select(years)] ?? "лет"}`);
export const formatRating = (rating: Barber["rating"]) => rating && rating.average.toLocaleString("ru-RU", { minimumFractionDigits: 1 });

/** Цена и длительность услуги у выбранного мастера. */
export const offerOf = (service: Service, barber?: Barber) => service.offers.find((offer) => offer.barber === barber?.slug);

/** Услуги приходят уже в нужном порядке, категории идут в порядке появления. */
export const groupByCategory = (services: Service[]) =>
  [...new Set(services.map((service) => service.category))].map((category) => ({ category, items: services.filter((service) => service.category === category) }));
