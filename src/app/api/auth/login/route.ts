import { z } from "zod";
import { assertSameOrigin } from "@/server/auth/guard";
import { login } from "@/server/auth/service";
import { sessionCookie } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { clientIp, json, parse, readJson, route } from "@/server/http";

const credentials = z.object({
  login: z.string({ error: "Введите логин" }).trim().min(1, { error: "Введите логин" }).max(100, { error: "Логин слишком длинный" }),
  password: z.string({ error: "Введите пароль" }).min(1, { error: "Введите пароль" }).max(200, { error: "Пароль слишком длинный" }),
});

export const POST = route(async (request) => {
  assertSameOrigin(request);
  const input = parse(credentials, await readJson(request));
  const { session, token } = await login(getDb(), { ...input, ip: clientIp(request) });
  return json({ user: { login: session.login, role: session.role } }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
