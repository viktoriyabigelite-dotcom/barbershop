-- Правила, которые Prisma описать не умеет. Базу нельзя обойти ни из сайта, ни из бота, ни из админки.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Записи: у мастера не бывает двух активных записей на одно время.
-- Границы [) позволяют начать следующую запись ровно в момент окончания предыдущей.
ALTER TABLE "bookings"
  ADD CONSTRAINT "booking_time_valid" CHECK (
    "ends_at" > "starts_at"
    AND EXTRACT(EPOCH FROM ("ends_at" - "starts_at")) = "duration_min" * 60
  ),
  ADD CONSTRAINT "booking_price_valid" CHECK ("price_amount" >= 0),
  ADD CONSTRAINT "booking_hold_valid" CHECK ("status" <> 'PENDING' OR "hold_expires_at" IS NOT NULL),
  ADD CONSTRAINT "booking_no_overlap" EXCLUDE USING gist (
    "barber_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  ) WHERE ("status" IN ('PENDING', 'CONFIRMED'));

ALTER TABLE "services"
  ADD CONSTRAINT "service_price_valid" CHECK ("price" >= 0),
  ADD CONSTRAINT "service_duration_valid" CHECK ("duration_min" BETWEEN 5 AND 600);

ALTER TABLE "barber_services"
  ADD CONSTRAINT "barber_service_price_valid" CHECK ("price_override" >= 0),
  ADD CONSTRAINT "barber_service_duration_valid" CHECK ("duration_override" BETWEEN 5 AND 600);

-- Перерыв задаётся обеими границами и лежит внутри рабочего дня.
ALTER TABLE "work_schedules"
  ADD CONSTRAINT "schedule_weekday_valid" CHECK ("weekday" BETWEEN 0 AND 6),
  ADD CONSTRAINT "schedule_hours_valid" CHECK ("start_min" >= 0 AND "start_min" < "end_min" AND "end_min" <= 1440),
  ADD CONSTRAINT "schedule_break_valid" CHECK (
    ("break_start" IS NULL AND "break_end" IS NULL)
    OR ("break_start" IS NOT NULL AND "break_end" IS NOT NULL
        AND "start_min" <= "break_start" AND "break_start" < "break_end" AND "break_end" <= "end_min")
  );

-- Часы нужны только особому графику и дополнительному перерыву.
ALTER TABLE "schedule_exceptions"
  ADD CONSTRAINT "exception_dates_valid" CHECK ("date_from" <= "date_to"),
  ADD CONSTRAINT "exception_hours_valid" CHECK (
    CASE WHEN "type" IN ('CUSTOM_HOURS', 'EXTRA_BREAK')
      THEN "start_min" IS NOT NULL AND "end_min" IS NOT NULL
           AND "start_min" >= 0 AND "start_min" < "end_min" AND "end_min" <= 1440
      ELSE "start_min" IS NULL AND "end_min" IS NULL
    END
  );

ALTER TABLE "clients"
  ADD CONSTRAINT "client_phone_valid" CHECK ("phone" ~ '^\+[1-9][0-9]{7,14}$');

ALTER TABLE "payments"
  ADD CONSTRAINT "payment_amount_valid" CHECK ("amount" > 0),
  ADD CONSTRAINT "payment_paid_valid" CHECK ("status" NOT IN ('PAID', 'REFUND_REQUIRED', 'REFUNDED') OR "paid_at" IS NOT NULL);

ALTER TABLE "reviews"
  ADD CONSTRAINT "review_rating_valid" CHECK ("rating" BETWEEN 1 AND 5);
