import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { connection } from "next/server";
import { BookingError } from "./booking/errors";
import { getBarber, listBarbers, listReviews, listServices } from "./catalog";
import { getDb } from "./db";

const CATALOG_TAG = "catalog";
const CATALOG_TTL_SEC = 300;
const HOME_REVIEWS = 5;

/** После правки в админке следующий посетитель сразу получает свежие данные. */
export const refreshCatalog = () => revalidateTag(CATALOG_TAG, { expire: 0 });

/** Каталог для страниц. connection откладывает запрос до посетителя, поэтому сборке база не нужна. */
function cached<Args extends string[], Result>(name: string, load: (...args: Args) => Promise<Result>) {
  const run = unstable_cache(load, [name], { tags: [CATALOG_TAG], revalidate: CATALOG_TTL_SEC });
  return async (...args: Args) => {
    await connection();
    return run(...args);
  };
}

export const siteServices = cached("services", () => listServices(getDb()));
export const siteBarbers = cached("barbers", () => listBarbers(getDb()));
export const siteReviews = cached("reviews", () => listReviews(getDb(), HOME_REVIEWS));

/** null вместо ошибки: иначе кэш продолжал бы показывать отключённого мастера. */
export const siteBarber = cached("barber", (slug: string) =>
  getBarber(getDb(), slug).catch((error: unknown) => {
    if (error instanceof BookingError && error.code === "NOT_FOUND") return null;
    throw error;
  }),
);
