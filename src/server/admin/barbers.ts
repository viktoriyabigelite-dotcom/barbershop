import { hash } from "@node-rs/argon2";
import { closingMinutes, OPENING_MINUTES } from "@/config/site";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit, type AuditAction } from "../auth/audit";
import { BookingError } from "../booking/errors";
import type { BarberFields } from "./fields";
import { discardPhoto, replacePhoto } from "./photos";
import { freeSlug, toSlug } from "./slug";

const MAX_WORKS = 30;
const LUNCH = { breakStart: 14 * 60, breakEnd: 15 * 60 };

const notFound = () => new BookingError("NOT_FOUND", "Мастер не найден");
const log = (tx: Prisma.TransactionClient, userId: string, action: AuditAction, entityId: string) => audit(tx, { userId, action, entity: "Barber", entityId });

/** Чего не хватает, чтобы показать мастера на сайте. */
const missing = (photoUrl: string, activeServices: number) => [...(photoUrl ? [] : ["портрет"]), ...(activeServices > 0 ? [] : ["хотя бы одна действующая услуга"])];

export const listAdminBarbers = (db: PrismaClient) =>
  db.barber.findMany({ orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }], select: { id: true, name: true, grade: true, photoUrl: true, isActive: true, _count: { select: { services: true, portfolio: true } } } });

const listWorks = (db: Prisma.TransactionClient, barberId: string) => db.portfolioImage.findMany({ where: { barberId }, orderBy: { sortOrder: "asc" }, select: { id: true, url: true, alt: true } });

export async function getAdminBarber(db: PrismaClient, id: string, now = new Date()) {
  const [barber, upcoming, works] = await Promise.all([
    db.barber.findUnique({
      where: { id },
      select: {
        id: true, slug: true, name: true, nameDative: true, grade: true, headline: true, experienceFrom: true, bio: true, approach: true, tags: true, photoUrl: true, sortOrder: true, isActive: true,
        user: { select: { login: true } },
        services: { select: { serviceId: true, priceOverride: true, durationOverride: true, service: { select: { isActive: true } } } },
      },
    }),
    db.booking.count({ where: { barberId: id, startsAt: { gt: now }, OR: [{ status: "CONFIRMED" }, { status: "PENDING", holdExpiresAt: { gt: now } }] } }),
    listWorks(db, id),
  ]);
  if (!barber) return null;
  const { user, services, ...profile } = barber;
  return {
    ...profile,
    login: user?.login ?? null,
    services: services.map(({ serviceId, priceOverride, durationOverride }) => ({ serviceId, price: priceOverride, durationMin: durationOverride })),
    works,
    upcoming,
    missing: missing(profile.photoUrl, services.filter(({ service }) => service.isActive).length),
  };
}

async function offers(tx: Prisma.TransactionClient, services: BarberFields["services"]) {
  const ids = services.map((item) => item.serviceId);
  const known = await tx.service.findMany({ where: { id: { in: ids } }, select: { isActive: true } });
  if (known.length !== ids.length) throw new BookingError("VALIDATION", "Одной из услуг больше нет, обновите страницу");
  return { active: known.filter((service) => service.isActive).length, rows: services.map(({ serviceId, price, durationMin }) => ({ serviceId, priceOverride: price, durationOverride: durationMin })) };
}

/** Новый мастер скрыт, пока администратор не добавит фото и не включит его. График: часы работы барбершопа. */
export async function createBarber(db: PrismaClient, userId: string, { services, ...profile }: BarberFields) {
  const base = toSlug(profile.name);
  return db.$transaction(async (tx) => {
    const { rows } = await offers(tx, services);
    const taken = await tx.barber.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } });
    const { id } = await tx.barber.create({
      data: {
        ...profile,
        slug: freeSlug(base, taken.map(({ slug }) => slug)),
        photoUrl: "",
        isActive: false,
        services: { create: rows },
        schedule: { create: Array.from({ length: 7 }, (_, weekday) => ({ weekday, startMin: OPENING_MINUTES, endMin: closingMinutes(weekday), ...LUNCH })) },
      },
      select: { id: true },
    });
    await log(tx, userId, "BARBER_CREATED", id);
    return { id };
  });
}

export async function updateBarber(db: PrismaClient, userId: string, id: string, { services, ...profile }: BarberFields) {
  await db.$transaction(async (tx) => {
    const barber = await tx.barber.findUnique({ where: { id }, select: { isActive: true } });
    if (!barber) throw notFound();
    const { active, rows } = await offers(tx, services);
    if (barber.isActive && active === 0) throw new BookingError("VALIDATION", "Мастер показан на сайте: оставьте хотя бы одну действующую услугу");
    await tx.barber.update({ where: { id }, data: { ...profile, services: { deleteMany: {}, create: rows } } });
    await log(tx, userId, "BARBER_UPDATED", id);
  });
}

/** Отключение не трогает записи и отзывы. Мастер пропадает с сайта и теряет доступ в кабинет. */
export async function setBarberActive(db: PrismaClient, userId: string, id: string, isActive: boolean) {
  await db.$transaction(async (tx) => {
    const barber = await tx.barber.findUnique({ where: { id }, select: { photoUrl: true, _count: { select: { services: { where: { service: { isActive: true } } } } } } });
    if (!barber) throw notFound();
    const lacks = missing(barber.photoUrl, barber._count.services);
    if (isActive && lacks.length > 0) throw new BookingError("VALIDATION", `Чтобы показать мастера, нужны: ${lacks.join(", ")}`);
    await tx.barber.update({ where: { id }, data: { isActive } });
    await log(tx, userId, isActive ? "BARBER_ENABLED" : "BARBER_DISABLED", id);
  });
}

/** Логин и пароль для кабинета. Прежние входы мастера завершаются. */
export async function setBarberAccess(db: PrismaClient, userId: string, id: string, { login, password }: { login: string; password: string }) {
  const passwordHash = await hash(password);
  await db.$transaction(async (tx) => {
    const barber = await tx.barber.findUnique({ where: { id }, select: { userId: true } });
    if (!barber) throw notFound();
    const owner = await tx.user.findUnique({ where: { login }, select: { id: true } });
    if (owner && owner.id !== barber.userId) throw new BookingError("VALIDATION", "Этот логин уже занят", { fields: [{ field: "login", message: "Этот логин уже занят" }] });
    if (barber.userId) await tx.user.update({ where: { id: barber.userId }, data: { login, passwordHash, isActive: true, tokenVersion: { increment: 1 } } });
    else await tx.user.create({ data: { login, passwordHash, role: "BARBER", barber: { connect: { id } } } });
    await log(tx, userId, "BARBER_ACCESS", id);
  });
}

export async function setBarberPhoto(db: PrismaClient, userId: string, id: string, file: File) {
  if (!(await db.barber.findUnique({ where: { id }, select: { id: true } }))) throw notFound();
  const photoUrl = await replacePhoto(file, "portrait", (url) =>
    db.$transaction(async (tx) => {
      const before = await tx.barber.findUniqueOrThrow({ where: { id }, select: { photoUrl: true } });
      await tx.barber.update({ where: { id }, data: { photoUrl: url } });
      await log(tx, userId, "BARBER_PHOTO", id);
      return before.photoUrl;
    }),
  );
  return { url: photoUrl };
}

export async function addWork(db: PrismaClient, userId: string, barberId: string, file: File, alt: string) {
  const barber = await db.barber.findUnique({ where: { id: barberId }, select: { _count: { select: { portfolio: true } } } });
  if (!barber) throw notFound();
  if (barber._count.portfolio >= MAX_WORKS) throw new BookingError("VALIDATION", `В галерее не больше ${MAX_WORKS} фото, удалите лишние`);
  await replacePhoto(file, "free", (url) =>
    db.$transaction(async (tx) => {
      const last = await tx.portfolioImage.aggregate({ where: { barberId }, _max: { sortOrder: true } });
      await tx.portfolioImage.create({ data: { barberId, url, alt, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
      await log(tx, userId, "GALLERY_UPDATED", barberId);
      return null;
    }),
  );
  return { works: await listWorks(db, barberId) };
}

/** Подписи и порядок. Список должен совпадать с галереей, иначе чужая правка потерялась бы молча. */
export async function saveWorks(db: PrismaClient, userId: string, barberId: string, images: { id: string; alt: string }[]) {
  await db.$transaction(async (tx) => {
    const saved = new Set((await listWorks(tx, barberId)).map((work) => work.id));
    if (saved.size !== images.length || new Set(images.map((image) => image.id)).size !== images.length || !images.every((image) => saved.has(image.id))) {
      throw new BookingError("VALIDATION", "Галерея уже изменилась, обновите страницу");
    }
    for (const [sortOrder, { id, alt }] of images.entries()) await tx.portfolioImage.update({ where: { id }, data: { alt, sortOrder } });
    await log(tx, userId, "GALLERY_UPDATED", barberId);
  });
  return { works: await listWorks(db, barberId) };
}

export async function removeWork(db: PrismaClient, userId: string, barberId: string, id: string) {
  const url = await db.$transaction(async (tx) => {
    const work = await tx.portfolioImage.findFirst({ where: { id, barberId }, select: { url: true } });
    if (!work) throw new BookingError("NOT_FOUND", "Этого фото уже нет, обновите страницу");
    await tx.portfolioImage.delete({ where: { id } });
    await log(tx, userId, "GALLERY_UPDATED", barberId);
    return work.url;
  });
  await discardPhoto(url);
  return { works: await listWorks(db, barberId) };
}
