import { requireRole } from "@/server/auth/guard";
import { getDb } from "@/server/db";
import { json, route } from "@/server/http";

export const GET = route(async (request) => {
  const session = await requireRole(getDb(), request);
  return json({ user: { login: session.login, role: session.role, ...(session.role === "BARBER" && { name: session.barberName }) } });
});
