import { slotsQuery } from "@/lib/booking-schema";
import { findOffer, getDays } from "@/server/booking/availability";
import { getDb } from "@/server/db";
import { json, parse, route } from "@/server/http";

/** ?barber=timur&service=haircut&from=2026-12-30&to=2027-01-05 */
export const GET = route(async (request) => {
  const { barber, service, from, to } = parse(slotsQuery, Object.fromEntries(new URL(request.url).searchParams));
  const db = getDb();
  const offer = await findOffer(db, barber, service);
  return json({ price: offer.price, durationMin: offer.durationMin, days: await getDays(db, offer, from, to) });
});
