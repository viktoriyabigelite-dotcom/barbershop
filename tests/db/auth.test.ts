import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { createFixture, type Fixture } from "./fixture";

const holder = vi.hoisted(() => ({ db: undefined as PrismaClient | undefined }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { recentAudit } from "@/server/auth/audit";
import { requireRole } from "@/server/auth/guard";
import { loginLimitKey, setAdminPassword } from "@/server/auth/service";
import { issueToken, readSession, SESSION_COOKIE } from "@/server/auth/session";
import { json, route } from "@/server/http";

const SECRET = "секрет только для тестов, длиннее 32 символов";
const mark = `test-${randomUUID()}`;
const PASSWORD = `пароль-${randomUUID()}`;
const ADMIN = `${mark}-admin`;
const BARBER = `${mark}-barber`;

let t: Fixture;
let adminId: string;
let barberUserId: string;
const logins = [ADMIN, BARBER, `${mark}-nobody`, `${mark}-flood`, `${mark}-new`];

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", SECRET);
  t = await createFixture();
  holder.db = t.db;
  const passwordHash = await hash(PASSWORD);
  const [admin, barber] = await Promise.all([
    t.db.user.create({ data: { login: ADMIN, passwordHash, role: "ADMIN" } }),
    t.db.user.create({ data: { login: BARBER, passwordHash, role: "BARBER", barber: { connect: { id: t.barberId } } } }),
  ]);
  adminId = admin.id;
  barberUserId = barber.id;
});
afterAll(async () => {
  vi.unstubAllEnvs();
  if (!t) return;
  const users = await t.db.user.findMany({ where: { login: { startsWith: mark } }, select: { id: true } });
  await t.db.auditLog.deleteMany({ where: { entityId: { in: users.map(({ id }) => id) } } });
  await t.db.user.deleteMany({ where: { login: { startsWith: mark } } });
  await t.db.rateLimit.deleteMany({ where: { OR: [{ key: { contains: mark } }, { key: { in: logins.map(loginLimitKey) } }] } });
  await t.destroy();
});

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost${path}`, { method: "POST", body: JSON.stringify(body), headers: { "X-Forwarded-For": `${mark}-${randomUUID()}`, ...headers } });
const signIn = (name: string, password = PASSWORD, headers?: Record<string, string>) => login(post("/api/auth/login", { login: name, password }, headers), undefined);
const cookieOf = (response: Response) => response.headers.get("Set-Cookie")?.split(";")[0] ?? "";
const whoAmI = (cookie: string) => me(new Request("http://localhost/api/auth/me", { headers: { cookie } }), undefined);
/** Закрытые обработчики, какими они будут в админке и кабинете. */
const adminOnly = route(async (request) => json(await requireRole(t.db, request, "ADMIN")));
const barberOnly = route(async (request) => json(await requireRole(t.db, request, "BARBER")));
const open = (cookie = "", init: RequestInit = {}) => new Request("http://localhost/api/closed", { ...init, headers: { cookie, ...init.headers } });

describe("вход", () => {
  it("верный пароль: защищённая cookie на 12 часов и запись в журнале", async () => {
    const response = await signIn(ADMIN);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user: { login: ADMIN, role: "ADMIN" } });
    const cookie = response.headers.get("Set-Cookie");
    for (const part of ["HttpOnly", "SameSite=Lax", "Max-Age=43200", "Path=/"]) expect(cookie).toContain(part);
    expect((await whoAmI(cookieOf(response))).status).toBe(200);
    expect(await t.db.auditLog.count({ where: { userId: adminId, action: "LOGIN" } })).toBe(1);
  });

  it("неверный пароль и чужой логин: одинаковый ответ, попытка видна в журнале", async () => {
    const [wrong, nobody] = await Promise.all([signIn(ADMIN, "не тот пароль"), signIn(`${mark}-nobody`)]);
    expect([wrong.status, nobody.status]).toEqual([401, 401]);
    expect(await wrong.json()).toEqual(await nobody.json());
    expect(wrong.headers.get("Set-Cookie")).toBeNull();
    expect((await recentAudit(t.db, 50)).filter((entry) => entry.login === ADMIN).map((entry) => entry.title)).toContain("Неудачный вход");
  });

  it("подбор пароля: после 20 попыток 429, даже если менять адрес", async () => {
    const codes = await Promise.all(Array.from({ length: 22 }, () => signIn(`${mark}-flood`).then((response) => response.status)));
    expect(codes.filter((code) => code === 429)).toHaveLength(2);
  });

  it("запрос с другого сайта отклоняется", async () => {
    expect((await signIn(ADMIN, PASSWORD, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await signIn(ADMIN, PASSWORD, { Origin: "http://localhost" })).status).toBe(200);
  });
});

describe("роли", () => {
  it("без входа 401, чужая роль 403, своя проходит", async () => {
    const [admin, barber] = (await Promise.all([signIn(ADMIN), signIn(BARBER)])).map(cookieOf);
    const code = async (handler: typeof adminOnly, cookie?: string) => (await handler(open(cookie), undefined)).status;
    expect([await code(adminOnly), await code(barberOnly)]).toEqual([401, 401]);
    expect([await code(adminOnly, admin), await code(barberOnly, admin)]).toEqual([200, 403]);
    expect([await code(adminOnly, barber), await code(barberOnly, barber)]).toEqual([403, 200]);
    // Мастер определяется сессией, а не запросом.
    expect(await (await barberOnly(open(barber), undefined)).json()).toMatchObject({ barberId: t.barberId });
    expect((await adminOnly(open(admin, { method: "POST", headers: { Origin: "https://evil.example" } }), undefined)).status).toBe(403);
  });

  it("подделанный, чужой и просроченный токен не принимаются", async () => {
    const user = { id: adminId, tokenVersion: 0 };
    const forged = await new SignJWT({ ver: 0 }).setProtectedHeader({ alg: "HS256" }).setSubject(adminId).setExpirationTime("1h").sign(new TextEncoder().encode("другой секрет такой же длины, 32+"));
    const unsigned = `${btoa('{"alg":"none"}')}.${btoa(JSON.stringify({ sub: adminId, ver: 0, exp: 9_999_999_999 }))}.`.replace(/=/g, "");
    for (const token of [forged, unsigned, "мусор"]) expect(await readSession(t.db, token)).toBeNull();
    const token = await issueToken(user);
    const after = (hours: number) => new Date(Date.now() + hours * 3_600_000);
    expect(await readSession(t.db, token, after(11.9))).not.toBeNull();
    expect(await readSession(t.db, token, after(12.1))).toBeNull();
  });

  it("отключённый мастер теряет доступ сразу и войти не может", async () => {
    const cookie = cookieOf(await signIn(BARBER));
    expect((await whoAmI(cookie)).status).toBe(200);
    await t.db.barber.update({ where: { id: t.barberId }, data: { isActive: false } });
    expect([(await whoAmI(cookie)).status, (await signIn(BARBER)).status]).toEqual([401, 401]);
    await t.db.barber.update({ where: { id: t.barberId }, data: { isActive: true } });
    await t.db.user.update({ where: { id: barberUserId }, data: { isActive: false } });
    expect((await whoAmI(cookie)).status).toBe(401);
    await t.db.user.update({ where: { id: barberUserId }, data: { isActive: true } });
  });
});

describe("выход и пароль", () => {
  it("обычный выход стирает cookie, выход везде завершает остальные входы", async () => {
    const [phone, laptop] = (await Promise.all([signIn(ADMIN), signIn(ADMIN)])).map(cookieOf);
    const leave = (path: string, cookie = "") => logout(post(path, {}, { cookie }), undefined);
    const single = await leave("/api/auth/logout", phone);
    expect(single.headers.get("Set-Cookie")).toContain(`${SESSION_COOKIE}=; `);
    expect(single.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await whoAmI(laptop ?? "")).status).toBe(200);
    await leave("/api/auth/logout?everywhere=1", phone);
    expect((await whoAmI(laptop ?? "")).status).toBe(401);
    expect((await leave("/api/auth/logout")).status).toBe(200);
    expect(await t.db.auditLog.count({ where: { userId: adminId, action: { in: ["LOGOUT", "LOGOUT_ALL"] } } })).toBe(2);
  });

  it("новый пароль администратора: старый не подходит, прежний вход завершён", async () => {
    const name = `${mark}-new`;
    await expect(setAdminPassword(t.db, { login: name, password: "короткий" })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(setAdminPassword(t.db, { login: BARBER, password: PASSWORD })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(await setAdminPassword(t.db, { login: name, password: PASSWORD })).toEqual({ login: name, created: true });
    const cookie = cookieOf(await signIn(name));
    expect(await setAdminPassword(t.db, { login: name, password: `${PASSWORD}-2` })).toEqual({ login: name, created: false });
    expect((await whoAmI(cookie)).status).toBe(401);
    expect([(await signIn(name)).status, (await signIn(name, `${PASSWORD}-2`)).status]).toEqual([401, 200]);
  });
});
