import type { PrismaClient } from "@/generated/prisma/client";
import { BookingError } from "./booking/errors";

export type Limit = { max: number; windowMin: number };

/** У мобильных операторов много людей выходит с одного адреса, поэтому лимит на адрес мягче, чем на телефон. */
export const BOOKING_PER_IP: Limit = { max: 30, windowMin: 10 };
export const BOOKING_PER_PHONE: Limit = { max: 10, windowMin: 60 };

/** Против подбора пароля. */
export const LOGIN_PER_IP: Limit = { max: 20, windowMin: 15 };
export const LOGIN_PER_USER: Limit = { max: 20, windowMin: 15 };

/** Считает обращение и отказывает сверх лимита. Счётчик в Postgres общий для всех экземпляров сайта. */
export async function consume(db: PrismaClient, key: string, { max, windowMin }: Limit, now = new Date()) {
  const size = windowMin * 60_000;
  const start = Math.floor(now.getTime() / size) * size;
  // Одним запросом, чтобы одновременные обращения не прочитали одно и то же число.
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "rate_limits" ("key", "window_start", "count") VALUES (${key}, ${new Date(start)}::timestamptz, 1)
    ON CONFLICT ("key", "window_start") DO UPDATE SET "count" = "rate_limits"."count" + 1
    RETURNING "count"`;
  if (row && row.count > max) throw new BookingError("RATE_LIMITED", undefined, { retryAfter: Math.ceil((start + size - now.getTime()) / 1000) });
}
