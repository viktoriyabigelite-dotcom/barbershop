import type { Prisma } from "@/generated/prisma/client";

/** Все действия журнала с подписями для админки. */
export const AUDIT_ACTIONS = {
  LOGIN: "Вход",
  LOGIN_FAILED: "Неудачный вход",
  LOGOUT: "Выход",
  LOGOUT_ALL: "Выход на всех устройствах",
  PASSWORD_SET: "Новый пароль",
  BARBER_CREATED: "Мастер добавлен",
  BARBER_UPDATED: "Мастер изменён",
  BARBER_ENABLED: "Мастер показан на сайте",
  BARBER_DISABLED: "Мастер отключён",
  BARBER_ACCESS: "Доступ в кабинет",
  BARBER_PHOTO: "Новый портрет",
  GALLERY_UPDATED: "Галерея изменена",
  SERVICE_CREATED: "Услуга добавлена",
  SERVICE_UPDATED: "Услуга изменена",
  SERVICE_ENABLED: "Услуга включена",
  SERVICE_DISABLED: "Услуга отключена",
  SERVICE_PHOTO: "Фото услуги",
} as const;
export type AuditAction = keyof typeof AUDIT_ACTIONS;

type Entry = { userId: string | null; action: AuditAction; entity: "User" | "Barber" | "Service"; entityId: string };

/** Принимает и транзакцию: тогда запись в журнале сохраняется только вместе с самим действием. */
export const audit = (tx: Prisma.TransactionClient, entry: Entry) => tx.auditLog.create({ data: entry });

/** У неудачного входа автора нет, вместо него показываем, чей логин пробовали. subject: кого или что меняли. */
export async function recentAudit(db: Prisma.TransactionClient, limit: number) {
  const rows = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, action: true, entity: true, entityId: true, createdAt: true, user: { select: { login: true } } },
  });
  const ids = (entity: Entry["entity"]) => ({ id: { in: rows.filter((row) => row.entity === entity).map((row) => row.entityId) } });
  const [users, barbers, services] = await Promise.all([
    db.user.findMany({ where: ids("User"), select: { id: true, login: true } }),
    db.barber.findMany({ where: ids("Barber"), select: { id: true, name: true } }),
    db.service.findMany({ where: ids("Service"), select: { id: true, name: true } }),
  ]);
  const logins = new Map(users.map(({ id, login }) => [id, login]));
  const names = new Map([...barbers, ...services].map(({ id, name }) => [id, name]));
  return rows.map(({ id, action, entityId, createdAt, user }) => ({
    id,
    createdAt,
    title: AUDIT_ACTIONS[action as AuditAction] ?? action,
    subject: names.get(entityId) ?? null,
    login: user?.login ?? logins.get(entityId) ?? "неизвестно",
  }));
}
