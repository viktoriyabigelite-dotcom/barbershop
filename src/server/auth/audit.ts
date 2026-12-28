import type { Prisma } from "@/generated/prisma/client";

/** Все действия журнала с подписями для админки. */
export const AUDIT_ACTIONS = {
  LOGIN: "Вход",
  LOGIN_FAILED: "Неудачный вход",
  LOGOUT: "Выход",
  LOGOUT_ALL: "Выход на всех устройствах",
  PASSWORD_SET: "Новый пароль",
} as const;
export type AuditAction = keyof typeof AUDIT_ACTIONS;

type Entry = { userId: string | null; action: AuditAction; entity: "User"; entityId: string };

/** Принимает и транзакцию: тогда запись в журнале сохраняется только вместе с самим действием. */
export const audit = (tx: Prisma.TransactionClient, entry: Entry) => tx.auditLog.create({ data: entry });

/** У неудачного входа автора нет, вместо него показываем, чей логин пробовали. */
export async function recentAudit(db: Prisma.TransactionClient, limit: number) {
  const rows = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, action: true, entity: true, entityId: true, createdAt: true, user: { select: { login: true } } },
  });
  const targets = await db.user.findMany({ where: { id: { in: rows.filter((row) => !row.user && row.entity === "User").map((row) => row.entityId) } }, select: { id: true, login: true } });
  const logins = new Map(targets.map(({ id, login }) => [id, login]));
  return rows.map(({ id, action, entityId, createdAt, user }) => ({
    id,
    createdAt,
    title: AUDIT_ACTIONS[action as AuditAction] ?? action,
    login: user?.login ?? logins.get(entityId) ?? "неизвестно",
  }));
}
