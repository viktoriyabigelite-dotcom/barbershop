import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/** DB_TARGET=test направляет миграции в тестовую ветку. */
const url = process.env.DB_TARGET === "test" ? process.env.TEST_DIRECT_URL : process.env.DIRECT_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Пустая строка нужна, чтобы `prisma generate` работал и без базы (например, при сборке).
  datasource: { url: url ?? "", shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL },
});
