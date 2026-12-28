import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { createFixture, type Fixture } from "./fixture";

const mocks = vi.hoisted(() => ({ db: undefined as PrismaClient | undefined, refresh: vi.fn(), put: vi.fn(), del: vi.fn() }));
vi.mock("@/server/db", () => ({ getDb: () => mocks.db }));
vi.mock("@/server/site-catalog", () => ({ refreshCatalog: mocks.refresh }));
vi.mock("@vercel/blob", () => ({ put: mocks.put, del: mocks.del }));

import { PUT as putAccess } from "@/app/api/admin/barbers/[id]/access/route";
import { PUT as putPhoto } from "@/app/api/admin/barbers/[id]/photo/route";
import { DELETE as deleteWork } from "@/app/api/admin/barbers/[id]/portfolio/[imageId]/route";
import { POST as postWork, PUT as putWorks } from "@/app/api/admin/barbers/[id]/portfolio/route";
import { PATCH as patchBarber, PUT as putBarber } from "@/app/api/admin/barbers/[id]/route";
import { POST as postBarber } from "@/app/api/admin/barbers/route";
import { DELETE as deletePhoto, PUT as putServicePhoto } from "@/app/api/admin/services/[id]/photo/route";
import { PATCH as patchService, PUT as putService } from "@/app/api/admin/services/[id]/route";
import { POST as postService } from "@/app/api/admin/services/route";
import { getAdminBarber } from "@/server/admin/barbers";
import { recentAudit } from "@/server/auth/audit";
import { loginLimitKey, login } from "@/server/auth/service";
import { issueToken, SESSION_COOKIE } from "@/server/auth/session";
import { getBarber, listServices } from "@/server/catalog";

const mark = `test-${randomUUID().slice(0, 13)}`;
const PASSWORD = `пароль-${randomUUID()}`;
let t: Fixture;
let admin: string;
let barber: string;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", "секрет только для тестов, длиннее 32 символов");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test");
  t = await createFixture();
  mocks.db = t.db;
  const enter = async (role: "ADMIN" | "BARBER") => {
    const user = await t.db.user.create({ data: { login: `${mark}-${role}`, passwordHash: "-", role, ...(role === "BARBER" && { barber: { connect: { id: t.otherBarberId } } }) } });
    return `${SESSION_COOKIE}=${await issueToken(user)}`;
  };
  [admin, barber] = await Promise.all([enter("ADMIN"), enter("BARBER")]);
});
beforeEach(() => {
  mocks.refresh.mockClear();
  mocks.del.mockReset().mockResolvedValue(undefined);
  mocks.put.mockReset().mockImplementation(async (path: string) => ({ url: `https://shop.public.blob.vercel-storage.com/${path}` }));
});
afterAll(async () => {
  vi.unstubAllEnvs();
  if (!t) return;
  const mine = { startsWith: mark };
  const [users, barbers, services] = await Promise.all([
    t.db.user.findMany({ where: { login: mine }, select: { id: true } }),
    t.db.barber.findMany({ where: { slug: mine }, select: { id: true } }),
    t.db.service.findMany({ where: { slug: mine }, select: { id: true } }),
  ]);
  const ids = [...users, ...barbers, ...services].map(({ id }) => id);
  await t.db.auditLog.deleteMany({ where: { OR: [{ entityId: { in: [...ids, t.barberId, t.serviceId] } }, { userId: { in: ids } }] } });
  await t.db.barber.deleteMany({ where: { slug: mine } });
  await t.db.service.deleteMany({ where: { slug: mine } });
  await t.db.serviceCategory.deleteMany({ where: { name: mine } });
  await t.db.user.deleteMany({ where: { login: mine } });
  await t.db.rateLimit.deleteMany({ where: { OR: [{ key: { contains: mark } }, { key: loginLimitKey(`${mark}-master`) }] } });
  await t.destroy();
});

const call = (method: string, body?: object | FormData, cookie = admin, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/admin", { method, headers: { cookie, ...headers }, body: body instanceof FormData ? body : body && JSON.stringify(body) });
const ctx = <Params extends object>(params: Params) => ({ params: Promise.resolve(params) });

/** Так Next.js вызывает обработчики адресов без [id]. */
const none = () => ({ params: Promise.resolve(undefined) });

const profile = (change: object = {}) => ({
  name: mark, nameDative: "Тесту", grade: "Барбер", headline: "Проверка", experienceFrom: 2020, bio: "О мастере", approach: "Подход", tags: ["Фейд"], sortOrder: 900,
  services: [{ serviceId: t.serviceId, price: 9_000_000, durationMin: null }],
  ...change,
});
const offer = (change: object = {}) => ({ name: mark, category: `${mark}-new`, description: "Проверка", price: 5_000_000, durationMin: 30, sortOrder: 5, imageAlt: "", ...change });
const picture = (width = 800, height = 1000) => sharp({ create: { width, height, channels: 3, background: "#884422" } });
const form = (bytes: Buffer | string, fields: Record<string, string> = {}) => {
  const data = new FormData();
  data.set("photo", new File([typeof bytes === "string" ? bytes : new Uint8Array(bytes)], "photo.jpg", { type: "image/jpeg" }));
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
const createBarber = async (change?: object) => (await (await postBarber(call("POST", profile(change)), none())).json()) as { id: string };

describe("доступ", () => {
  it("гость 401, мастер 403, чужой сайт 403, и ничего не меняется", async () => {
    const attempt = async (cookie: string, headers?: Record<string, string>) =>
      (await Promise.all([postBarber(call("POST", profile(), cookie, headers), none()), putService(call("PUT", offer(), cookie, headers), ctx({ id: t.serviceId })), putAccess(call("PUT", { login: mark, password: PASSWORD }, cookie, headers), ctx({ id: t.otherBarberId }))])).map((response) => response.status);
    expect(await attempt("")).toEqual([401, 401, 401]);
    expect(await attempt(barber)).toEqual([403, 403, 403]);
    expect(await attempt(admin, { Origin: "https://evil.example" })).toEqual([403, 403, 403]);
    expect(await t.db.barber.count({ where: { slug: { startsWith: mark } } })).toBe(0);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("мастера", () => {
  it("новый мастер скрыт и с графиком, показать его можно только с портретом", async () => {
    const { id } = await createBarber();
    const saved = await t.db.barber.findUniqueOrThrow({ where: { id }, include: { schedule: true, services: true } });
    expect(saved).toMatchObject({ slug: mark, isActive: false, services: [{ serviceId: t.serviceId, priceOverride: 9_000_000, durationOverride: null }] });
    expect(saved.schedule).toHaveLength(7);
    expect(mocks.refresh).toHaveBeenCalledOnce();

    const refused = await patchBarber(call("PATCH", { isActive: true }), ctx({ id }));
    expect(refused.status).toBe(422);
    expect((await refused.json()).error.message).toContain("портрет");

    expect((await putPhoto(call("PUT", form(await picture().jpeg().toBuffer())), ctx({ id }))).status).toBe(200);
    expect((await patchBarber(call("PATCH", { isActive: true }), ctx({ id }))).status).toBe(200);
    expect(await getBarber(t.db, mark)).toMatchObject({ name: mark, services: [{ slug: t.serviceSlug, price: 9_000_000 }] });
    expect((await putBarber(call("PUT", profile({ services: [] })), ctx({ id }))).status).toBe(422);

    expect((await patchBarber(call("PATCH", { isActive: false }), ctx({ id }))).status).toBe(200);
    await expect(getBarber(t.db, mark)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await createBarber()).id).not.toBe(id);
    expect(await t.db.barber.count({ where: { slug: `${mark}-2` } })).toBe(1);
  });

  it("правка меняет анкету и услуги, адрес страницы остаётся", async () => {
    const { id } = await createBarber();
    const { slug } = await t.db.barber.findUniqueOrThrow({ where: { id } });
    expect((await putBarber(call("PUT", profile({ name: "Другое имя", tags: [], services: [{ serviceId: t.serviceId, price: null, durationMin: 45 }] })), ctx({ id }))).status).toBe(200);
    expect(await getAdminBarber(t.db, id)).toMatchObject({ slug, name: "Другое имя", tags: [], services: [{ serviceId: t.serviceId, price: null, durationMin: 45 }] });
  });

  it("неверные данные: 422 с названием поля, чужие id не принимаются", async () => {
    const cases: [object, string][] = [
      [{ name: " " }, "name"],
      [{ experienceFrom: 2999 }, "experienceFrom"],
      [{ services: [{ serviceId: t.serviceId, price: 0, durationMin: null }] }, "services.0.price"],
      [{ services: [1, 2].map(() => ({ serviceId: t.serviceId, price: null, durationMin: null })) }, "services"],
    ];
    for (const [change, field] of cases) {
      const response = await postBarber(call("POST", profile(change)), none());
      expect(response.status).toBe(422);
      expect((await response.json()).error.details.fields[0].field).toBe(field);
    }
    expect((await postBarber(call("POST", profile({ services: [{ serviceId: randomUUID(), price: null, durationMin: null }] })), none())).status).toBe(422);
    expect((await putBarber(call("PUT", profile()), ctx({ id: randomUUID() }))).status).toBe(404);
    expect((await putBarber(call("PUT", profile()), ctx({ id: "1" }))).status).toBe(404);
  });

  it("предстоящие записи считаются, после отключения остаются", async () => {
    const before = await getAdminBarber(t.db, t.barberId);
    await t.book("16:00");
    expect((await getAdminBarber(t.db, t.barberId))?.upcoming).toBe((before?.upcoming ?? 0) + 1);
    expect((await patchBarber(call("PATCH", { isActive: false }), ctx({ id: t.barberId }))).status).toBe(200);
    expect(await t.db.booking.count({ where: { barberId: t.barberId, status: "CONFIRMED" } })).toBe(1);
    await expect(t.book("18:00")).rejects.toMatchObject({ name: "BookingError" });
    await t.db.barber.update({ where: { id: t.barberId }, data: { isActive: true } });
  });

  it("доступ в кабинет: мастер входит, новый пароль отменяет старый, занятый логин отклоняется", async () => {
    const { id } = await createBarber();
    await t.db.barber.update({ where: { id }, data: { isActive: true } });
    const name = `${mark}-master`;
    const open = async (body: object) => (await putAccess(call("PUT", body), ctx({ id }))).status;
    const enter = (password: string) => login(t.db, { login: name, password, ip: `${mark}-ip` });
    expect(await open({ login: name, password: "короткий" })).toBe(422);
    expect(await open({ login: `${mark}-ADMIN`, password: PASSWORD })).toBe(422);
    expect(await open({ login: name, password: PASSWORD })).toBe(200);
    expect((await enter(PASSWORD)).session).toMatchObject({ role: "BARBER", barberId: id });
    expect(await open({ login: name, password: `${PASSWORD}-2` })).toBe(200);
    await expect(enter(PASSWORD)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect((await enter(`${PASSWORD}-2`)).session.role).toBe("BARBER");
  });
});

describe("фото", () => {
  it("портрет обрезается 3:4, скрытые данные убираются, прежний файл удаляется", async () => {
    const { id } = await createBarber();
    const source = await picture(1200, 900).withExif({ IFD0: { Copyright: "секретная метка" } }).jpeg().toBuffer();
    expect((await sharp(source).metadata()).exif).toBeDefined();
    await putPhoto(call("PUT", form(source)), ctx({ id }));
    const [path, bytes] = mocks.put.mock.calls[0] ?? [];
    expect(path).toMatch(/^photos\/[0-9a-f-]{36}\.webp$/);
    expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", width: 900, height: 1200 });
    expect((await sharp(bytes).metadata()).exif).toBeUndefined();
    const first = (await t.db.barber.findUniqueOrThrow({ where: { id } })).photoUrl;
    expect(mocks.del).not.toHaveBeenCalled();
    await putPhoto(call("PUT", form(source)), ctx({ id }));
    expect(mocks.del).toHaveBeenCalledExactlyOnceWith(first);
  });

  it("не фото, крошечное и слишком большое отклоняются до хранилища", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><script>alert(1)</script></svg>';
    const files = ["просто текст", svg, await picture(900, 900).gif().toBuffer(), await picture(200, 200).jpeg().toBuffer(), Buffer.alloc(4 * 1024 * 1024 + 1)];
    for (const file of files) expect((await putPhoto(call("PUT", form(file)), ctx({ id: t.barberId }))).status).toBe(422);
    expect((await putPhoto(call("PUT", new FormData()), ctx({ id: t.barberId }))).status).toBe(422);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("без ключа хранилища понятный отказ", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    const response = await putPhoto(call("PUT", form(await picture().png().toBuffer())), ctx({ id: t.barberId }));
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test");
    expect(response.status).toBe(503);
    expect((await response.json()).error.message).toContain("не подключено");
  });

  it("галерея: добавление, порядок и подписи, удаление только своего фото", async () => {
    const { id } = await createBarber();
    const bytes = await picture(2000, 1000).webp().toBuffer();
    const add = async (alt: string) => (await (await postWork(call("POST", form(bytes, { alt })), ctx({ id }))).json()).works as { id: string; url: string; alt: string }[];
    expect((await postWork(call("POST", form(bytes)), ctx({ id }))).status).toBe(422);
    await add("первая");
    const [one, two] = await add("вторая");
    if (!one || !two) throw new Error("Работы не сохранились");
    expect(await sharp(mocks.put.mock.calls[0]?.[1]).metadata()).toMatchObject({ width: 1600, height: 800 });

    const reordered = await putWorks(call("PUT", { images: [{ id: two.id, alt: "вторая" }, { id: one.id, alt: "новая подпись" }] }), ctx({ id }));
    expect((await reordered.json()).works.map((work: { alt: string }) => work.alt)).toEqual(["вторая", "новая подпись"]);
    expect((await putWorks(call("PUT", { images: [{ id: one.id, alt: "x" }] }), ctx({ id }))).status).toBe(422);
    expect((await deleteWork(call("DELETE"), ctx({ id: t.barberId, imageId: one.id }))).status).toBe(404);
    expect((await (await deleteWork(call("DELETE"), ctx({ id, imageId: one.id }))).json()).works).toHaveLength(1);
    expect(mocks.del).toHaveBeenCalledExactlyOnceWith(one.url);
  });
});

describe("услуги", () => {
  it("создание с новой категорией, правка, отключение, фото и журнал", async () => {
    const { id } = await (await postService(call("POST", offer()), none())).json();
    expect(await t.db.service.findUniqueOrThrow({ where: { id }, include: { category: true } })).toMatchObject({ slug: mark, price: 5_000_000, imageAlt: null, category: { name: `${mark}-new` } });
    await t.db.barberService.create({ data: { barberId: t.barberId, serviceId: id } });
    const visible = async () => (await listServices(t.db)).find((service) => service.slug === mark);

    expect((await putService(call("PUT", offer({ price: 6_000_000 })), ctx({ id }))).status).toBe(200);
    expect(await visible()).toMatchObject({ price: 6_000_000, minPrice: 6_000_000 });
    expect(await t.db.serviceCategory.count({ where: { name: `${mark}-new` } })).toBe(1);

    await putServicePhoto(call("PUT", form(await picture().jpeg().toBuffer())), ctx({ id }));
    expect(await visible()).toMatchObject({ imageAlt: mark, imageUrl: expect.stringContaining("/photos/") });
    await deletePhoto(call("DELETE"), ctx({ id }));
    expect((await visible())?.imageUrl).toBeNull();
    expect(mocks.del).toHaveBeenCalledOnce();

    expect((await patchService(call("PATCH", { isActive: false }), ctx({ id }))).status).toBe(200);
    expect(await visible()).toBeUndefined();
    const journal = (await recentAudit(t.db, 100)).filter((entry) => entry.subject === mark && entry.login === `${mark}-ADMIN`).map((entry) => entry.title);
    for (const title of ["Услуга добавлена", "Услуга изменена", "Фото услуги", "Услуга отключена"]) expect(journal).toContain(title);
  });

  it("неверные цена и длительность отклоняются", async () => {
    for (const change of [{ price: 0 }, { price: 3_000_000_000 }, { price: 100.5 }, { durationMin: 7 }, { durationMin: 605 }, { category: "" }]) {
      expect((await postService(call("POST", offer(change)), none())).status).toBe(422);
    }
    expect((await putService(call("PUT", offer()), ctx({ id: randomUUID() }))).status).toBe(404);
  });
});
