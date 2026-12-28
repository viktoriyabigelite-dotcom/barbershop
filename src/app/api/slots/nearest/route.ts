import { nearestQuery } from "@/lib/booking-schema";
import { getNearest } from "@/server/booking/availability";
import { getDb } from "@/server/db";
import { json, parse, route } from "@/server/http";

/** Ближайшие свободные дни всех мастеров. ?service=haircut оставляет тех, кто делает услугу. */
export const GET = route(async (request) => {
  const { service } = parse(nearestQuery, Object.fromEntries(new URL(request.url).searchParams));
  return json({ barbers: await getNearest(getDb(), service) });
});
