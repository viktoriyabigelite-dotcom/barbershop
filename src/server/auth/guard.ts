import type { PrismaClient } from "@/generated/prisma/client";
import { BookingError } from "../booking/errors";
import { readSession, tokenFrom, type Session } from "./session";

/** Запрос на изменение принимается только со страниц самого сайта. Не браузеры заголовок Origin не присылают. */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin === null) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  if (!URL.canParse(origin) || new URL(origin).host !== host) throw new BookingError("FORBIDDEN", "Запрос пришёл с другого сайта");
}

/** Стоит первой строкой в каждом закрытом обработчике. Без ролей пускает любого вошедшего. */
export async function requireRole<Role extends Session["role"]>(db: PrismaClient, request: Request, ...roles: Role[]): Promise<Extract<Session, { role: Role }>> {
  if (request.method !== "GET" && request.method !== "HEAD") assertSameOrigin(request);
  const session = await readSession(db, tokenFrom(request));
  if (!session) throw new BookingError("UNAUTHORIZED");
  if (roles.length > 0 && !roles.some((role) => role === session.role)) throw new BookingError("FORBIDDEN", "Недостаточно прав");
  return session as Extract<Session, { role: Role }>;
}
