import { jwtVerify, SignJWT } from "jose";
import type { PrismaClient } from "@/generated/prisma/client";

/** Сессия администратора и мастера (spec.md, раздел 7). В токене только id: роль и доступ каждый раз берутся из базы. */
export const SESSION_COOKIE = "zulf_session";
const SESSION_SEC = 12 * 60 * 60;
const MIN_SECRET = 32;

export type Session = { userId: string; login: string } & ({ role: "ADMIN" } | { role: "BARBER"; barberId: string; barberName: string });

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < MIN_SECRET) throw new Error(`Задайте JWT_SECRET не короче ${MIN_SECRET} символов`);
  return new TextEncoder().encode(value);
}

export const SESSION_USER = {
  id: true,
  login: true,
  role: true,
  isActive: true,
  tokenVersion: true,
  barber: { select: { id: true, name: true, isActive: true } },
} as const;

type SessionUser = { id: string; login: string; role: "ADMIN" | "BARBER"; isActive: boolean; barber: { id: string; name: string; isActive: boolean } | null };

/** Отключённый пользователь и мастер без действующей карточки доступа не имеют. */
export function toSession({ id: userId, login, role, isActive, barber }: SessionUser): Session | null {
  if (!isActive) return null;
  if (role === "ADMIN") return { userId, login, role };
  return barber?.isActive ? { userId, login, role, barberId: barber.id, barberName: barber.name } : null;
}

export function issueToken({ id, tokenVersion }: { id: string; tokenVersion: number }, now = new Date()) {
  const issued = Math.floor(now.getTime() / 1000);
  return new SignJWT({ ver: tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(id)
    .setIssuedAt(issued)
    .setExpirationTime(issued + SESSION_SEC)
    .sign(secret());
}

export async function readSession(db: PrismaClient, token: string | undefined, now = new Date()): Promise<Session | null> {
  if (!token) return null;
  const claims = await jwtVerify(token, secret(), { algorithms: ["HS256"], currentDate: now }).then(
    ({ payload }) => payload,
    () => null,
  );
  if (!claims?.sub) return null;
  const user = await db.user.findUnique({ where: { id: claims.sub }, select: SESSION_USER });
  return user && user.tokenVersion === claims.ver ? toSession(user) : null;
}

/** На компьютере разработчика сайт открыт по http, поэтому Secure включается только в рабочей сборке. */
const cookie = (value: string, maxAge: number) =>
  [`${SESSION_COOKIE}=${value}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAge}`, ...(process.env.NODE_ENV === "production" ? ["Secure"] : [])].join("; ");
export const sessionCookie = (token: string) => cookie(token, SESSION_SEC);
export const clearedCookie = () => cookie("", 0);

export function tokenFrom(request: Request) {
  const pair = request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((item) => item.startsWith(`${SESSION_COOKIE}=`));
  return pair?.slice(SESSION_COOKIE.length + 1);
}
