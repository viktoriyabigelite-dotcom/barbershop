import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { requireRole } from "../auth/guard";
import { BookingError } from "../booking/errors";
import { getDb } from "../db";
import { json, route } from "../http";
import { refreshCatalog } from "../site-catalog";

type Call<Params> = { db: PrismaClient; request: Request; userId: string; params: Params };

/** Обработчик каталога в админке: пускает только администратора, после правки обновляет сайт. */
export const catalogRoute = <Params = object>(handler: (call: Call<Params>) => Promise<object | void>) =>
  route(async (request, context: { params: Promise<Params | undefined> }) => {
    const db = getDb();
    const { userId } = await requireRole(db, request, "ADMIN");
    // У адресов без [id] Next.js передаёт undefined.
    const params = (await context.params) ?? ({} as Params);
    if (!z.record(z.string(), z.uuid()).safeParse(params).success) throw new BookingError("NOT_FOUND", "Страница устарела, обновите её");
    const result = await handler({ db, request, userId, params });
    refreshCatalog();
    return json(result ?? { ok: true });
  });
