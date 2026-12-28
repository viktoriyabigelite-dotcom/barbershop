import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { HOME } from "@/lib/roles";
import { getDb } from "../db";
import { readSession, SESSION_COOKIE, type Session } from "./session";

export const currentSession = async () => readSession(getDb(), (await cookies()).get(SESSION_COOKIE)?.value);

/** Вызывается в каждой закрытой странице, а не в layout: при переходах layout не выполняется заново. */
export async function requirePage<Role extends Session["role"]>(role: Role): Promise<Extract<Session, { role: Role }>> {
  const session = await currentSession();
  if (!session) redirect("/login");
  if (session.role !== role) redirect(HOME[session.role]);
  return session as Extract<Session, { role: Role }>;
}
