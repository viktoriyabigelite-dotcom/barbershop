import { bookingRequest, idempotencyKey } from "@/lib/booking-schema";
import { shopInstant, toMinutes } from "@/lib/time";
import { findOffer, getAlternatives } from "@/server/booking/availability";
import { BookingError } from "@/server/booking/errors";
import { createBooking } from "@/server/booking/service";
import { getDb } from "@/server/db";
import { clientIp, json, parse, readJson, route } from "@/server/http";
import { BOOKING_PER_IP, BOOKING_PER_PHONE, consume } from "@/server/rate-limit";

export const POST = route(async (request) => {
  const db = getDb();
  await consume(db, `booking:ip:${clientIp(request)}`, BOOKING_PER_IP);
  const key = parse(idempotencyKey, request.headers.get("idempotency-key"));
  const { barber, service, date, time, name, phone, paymentMode } = parse(bookingRequest, await readJson(request));
  await consume(db, `booking:phone:${phone}`, BOOKING_PER_PHONE);

  const offer = await findOffer(db, barber, service);
  try {
    const booking = await createBooking(db, {
      // Приставка отделяет ключи сайта от ключей бота и админки.
      idempotencyKey: `site:${key}`,
      barberId: offer.barberId,
      serviceId: offer.serviceId,
      startsAt: shopInstant(date, toMinutes(time)),
      client: { name, phone },
      source: "SITE",
      paymentMode,
    });
    const { status, startsAt, endsAt, holdExpiresAt, priceAmount, linkToken } = booking;
    return json({ booking: { status, startsAt, endsAt, holdExpiresAt, price: priceAmount, token: linkToken } }, { status: 201 });
  } catch (error) {
    if (error instanceof BookingError && (error.code === "SLOT_TAKEN" || error.code === "BARBER_UNAVAILABLE")) {
      throw new BookingError(error.code, error.message, await getAlternatives(db, offer, date));
    }
    throw error;
  }
});
