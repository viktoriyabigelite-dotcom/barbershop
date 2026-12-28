import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { setAdminPassword } from "@/server/auth/service";

/** Задаёт пароль администратора из ADMIN_LOGIN и ADMIN_PASSWORD в .env.local. Запуск: npm run admin:password */
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  const isTest = process.env.DB_TARGET === "test";
  const connectionString = isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Не задан адрес базы в .env.local");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 15_000 }) });
  try {
    const { login, created } = await setAdminPassword(db, { login: process.env.ADMIN_LOGIN ?? "", password: process.env.ADMIN_PASSWORD ?? "" });
    console.log(created ? `Создан администратор ${login}.` : `Пароль администратора ${login} обновлён, прежние входы завершены.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
