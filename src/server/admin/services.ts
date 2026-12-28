import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { audit, type AuditAction } from "../auth/audit";
import { BookingError } from "../booking/errors";
import type { ServiceFields } from "./fields";
import { discardPhoto, replacePhoto } from "./photos";
import { freeSlug, toSlug } from "./slug";

const notFound = () => new BookingError("NOT_FOUND", "Услуга не найдена");
const log = (tx: Prisma.TransactionClient, userId: string, action: AuditAction, entityId: string) => audit(tx, { userId, action, entity: "Service", entityId });

const ORDER = [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }] satisfies Prisma.ServiceOrderByWithRelationInput[];

/** barbers: сколько действующих мастеров делают услугу. Без мастера услуги на сайте нет. */
export async function listAdminServices(db: PrismaClient) {
  const services = await db.service.findMany({
    orderBy: ORDER,
    select: { id: true, name: true, durationMin: true, price: true, isActive: true, category: { select: { name: true } }, _count: { select: { barbers: { where: { barber: { isActive: true } } } } } },
  });
  return services.map(({ category, _count, ...service }) => ({ ...service, category: category.name, barbers: _count.barbers }));
}

export async function getAdminService(db: PrismaClient, id: string) {
  const service = await db.service.findUnique({
    where: { id },
    select: { id: true, name: true, description: true, durationMin: true, price: true, imageUrl: true, imageAlt: true, sortOrder: true, isActive: true, category: { select: { name: true } } },
  });
  return service && { ...service, category: service.category.name };
}

export const listCategories = async (db: PrismaClient) => (await db.serviceCategory.findMany({ orderBy: { sortOrder: "asc" }, select: { name: true } })).map(({ name }) => name);

/** Новая категория создаётся сама и встаёт в конец списка. */
async function toRow(tx: Prisma.TransactionClient, { category: name, imageAlt, ...fields }: ServiceFields) {
  const last = await tx.serviceCategory.aggregate({ _max: { sortOrder: true } });
  const { id: categoryId } = await tx.serviceCategory.upsert({ where: { name }, create: { name, sortOrder: (last._max.sortOrder ?? -1) + 1 }, update: {}, select: { id: true } });
  return { ...fields, categoryId, imageAlt: imageAlt || null };
}

export async function createService(db: PrismaClient, userId: string, fields: ServiceFields) {
  const base = toSlug(fields.name);
  return db.$transaction(async (tx) => {
    const taken = await tx.service.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } });
    const { id } = await tx.service.create({ data: { ...(await toRow(tx, fields)), slug: freeSlug(base, taken.map(({ slug }) => slug)) }, select: { id: true } });
    await log(tx, userId, "SERVICE_CREATED", id);
    return { id };
  });
}

/** Новая цена действует для новых записей: в уже созданных хранится прежняя. */
export async function updateService(db: PrismaClient, userId: string, id: string, fields: ServiceFields) {
  await db.$transaction(async (tx) => {
    if (!(await tx.service.findUnique({ where: { id }, select: { id: true } }))) throw notFound();
    await tx.service.update({ where: { id }, data: await toRow(tx, fields) });
    await log(tx, userId, "SERVICE_UPDATED", id);
  });
}

export async function setServiceActive(db: PrismaClient, userId: string, id: string, isActive: boolean) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.service.updateMany({ where: { id }, data: { isActive } });
    if (count === 0) throw notFound();
    await log(tx, userId, isActive ? "SERVICE_ENABLED" : "SERVICE_DISABLED", id);
  });
}

export async function setServicePhoto(db: PrismaClient, userId: string, id: string, file: File) {
  const service = await db.service.findUnique({ where: { id }, select: { name: true } });
  if (!service) throw notFound();
  const url = await replacePhoto(file, "free", (imageUrl) =>
    db.$transaction(async (tx) => {
      const before = await tx.service.findUniqueOrThrow({ where: { id }, select: { imageUrl: true, imageAlt: true } });
      await tx.service.update({ where: { id }, data: { imageUrl, imageAlt: before.imageAlt ?? service.name } });
      await log(tx, userId, "SERVICE_PHOTO", id);
      return before.imageUrl;
    }),
  );
  return { url };
}

/** Услуга без фото остаётся в прайсе, но пропадает из блока с фотографиями на главной. */
export async function removeServicePhoto(db: PrismaClient, userId: string, id: string) {
  const url = await db.$transaction(async (tx) => {
    const service = await tx.service.findUnique({ where: { id }, select: { imageUrl: true } });
    if (!service) throw notFound();
    await tx.service.update({ where: { id }, data: { imageUrl: null } });
    await log(tx, userId, "SERVICE_PHOTO", id);
    return service.imageUrl;
  });
  await discardPhoto(url);
  return { url: null };
}
