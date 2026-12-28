import { expect, it } from "vitest";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { cancelBooking } from "@/server/booking/service";
import { route } from "@/server/http";

it("очередь не успела подойти: 503 с просьбой повторить, а не 500", async () => {
  const timeout = new Prisma.PrismaClientKnownRequestError("Unable to start a transaction in the given time", { code: "P2028", clientVersion: "test" });
  const db = { $transaction: () => Promise.reject(timeout) } as unknown as PrismaClient;
  const handler = route(async () => Response.json(await cancelBooking(db, { bookingId: "1", actor: { role: "ADMIN" } })));
  const response = await handler(new Request("http://localhost"), undefined);
  expect(response.status).toBe(503);
  expect(response.headers.get("Retry-After")).toBe("2");
  expect(await response.json()).toMatchObject({ error: { code: "BUSY" } });
});
