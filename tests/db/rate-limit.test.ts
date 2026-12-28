import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { consume } from "@/server/rate-limit";
import { fails, later, NOW, requireTestDatabase } from "./fixture";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: requireTestDatabase(), max: 5 }) });
const mark = `test-${randomUUID()}`;
const limit = { max: 3, windowMin: 10 };
afterAll(async () => {
  await db.rateLimit.deleteMany({ where: { key: { startsWith: mark } } });
  await db.$disconnect();
});

it("пропускает до лимита, затем отказывает и говорит, сколько ждать", async () => {
  const key = `${mark}-a`;
  for (let i = 0; i < limit.max; i++) await consume(db, key, limit, NOW);
  await expect(consume(db, key, limit, later(4))).rejects.toMatchObject({ code: "RATE_LIMITED", details: { retryAfter: 360 } });
  await consume(db, `${mark}-other`, limit, NOW);
  await consume(db, key, limit, later(10));
});

it("одновременные обращения считаются все", async () => {
  const results = await Promise.allSettled(Array.from({ length: 8 }, () => consume(db, `${mark}-b`, limit, NOW)));
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(limit.max);
  await fails(consume(db, `${mark}-b`, limit, NOW), "RATE_LIMITED");
});
