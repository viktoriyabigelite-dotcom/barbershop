import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForDb = globalThis as unknown as { db?: PrismaClient };

function connect() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Не задана переменная DATABASE_URL");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 5, connectionTimeoutMillis: 10_000 }) });
}

/** Одно подключение на процесс. Создаётся при первом запросе, поэтому сборка проходит и без базы. */
export function getDb() {
  return (globalForDb.db ??= connect());
}
