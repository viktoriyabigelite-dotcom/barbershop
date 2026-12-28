import { createHash } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import type { PrismaClient } from "@/generated/prisma/client";
import { BookingError } from "../booking/errors";
import { consume, LOGIN_PER_IP, LOGIN_PER_USER } from "../rate-limit";
import { audit } from "./audit";
import { issueToken, SESSION_USER, toSession, type Session } from "./session";

export const MIN_PASSWORD = 12;

/** Для несуществующего логина проверяется пустышка: по времени ответа нельзя узнать, есть ли такой логин. */
let decoy: Promise<string> | undefined;
const decoyHash = () => (decoy ??= hash("пароль, которого ни у кого нет"));

/** В поле логина могли по ошибке ввести пароль, поэтому в счётчике хранится только отпечаток. */
export const loginLimitKey = (login: string) => `login:user:${createHash("sha256").update(login.toLowerCase()).digest("hex").slice(0, 32)}`;

export async function login(db: PrismaClient, input: { login: string; password: string; ip: string }): Promise<{ session: Session; token: string }> {
  await consume(db, `login:ip:${input.ip}`, LOGIN_PER_IP);
  await consume(db, loginLimitKey(input.login), LOGIN_PER_USER);

  const user = await db.user.findUnique({ where: { login: input.login }, select: { ...SESSION_USER, passwordHash: true } });
  const matches = await verify(user?.passwordHash ?? (await decoyHash()), input.password);
  const session = user && matches ? toSession(user) : null;
  if (!user || !session) {
    if (user) await audit(db, { userId: null, action: "LOGIN_FAILED", entity: "User", entityId: user.id });
    // Ответ один на все случаи: он не подсказывает, что именно неверно.
    throw new BookingError("UNAUTHORIZED", "Неверный логин или пароль");
  }
  await audit(db, { userId: user.id, action: "LOGIN", entity: "User", entityId: user.id });
  return { session, token: await issueToken(user) };
}

/** Обычный выход стирает cookie на этом устройстве. everywhere завершает все входы пользователя. */
export async function logout(db: PrismaClient, { userId }: Session, everywhere: boolean) {
  await db.$transaction(async (tx) => {
    if (everywhere) await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
    await audit(tx, { userId, action: everywhere ? "LOGOUT_ALL" : "LOGOUT", entity: "User", entityId: userId });
  });
}

/** Создаёт администратора или меняет его пароль. Прежние входы завершаются. */
export async function setAdminPassword(db: PrismaClient, input: { login: string; password: string }) {
  const login = input.login.trim();
  if (!login || input.password.length < MIN_PASSWORD) throw new BookingError("VALIDATION", `Нужны логин и пароль от ${MIN_PASSWORD} символов`);
  const passwordHash = await hash(input.password);
  return db.$transaction(async (tx) => {
    const saved = await tx.user.findUnique({ where: { login }, select: { id: true, role: true } });
    if (saved && saved.role !== "ADMIN") throw new BookingError("VALIDATION", "Этот логин занят мастером");
    const user = saved
      ? await tx.user.update({ where: { id: saved.id }, data: { passwordHash, isActive: true, tokenVersion: { increment: 1 } } })
      : await tx.user.create({ data: { login, passwordHash, role: "ADMIN" } });
    await audit(tx, { userId: user.id, action: "PASSWORD_SET", entity: "User", entityId: user.id });
    return { login, created: !saved };
  });
}
