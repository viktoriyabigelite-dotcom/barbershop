import { assertSameOrigin } from "@/server/auth/guard";
import { logout } from "@/server/auth/service";
import { clearedCookie, readSession, tokenFrom } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { json, route } from "@/server/http";

/** ?everywhere=1 завершает входы на всех устройствах. Без действующей сессии просто стирает cookie. */
export const POST = route(async (request) => {
  assertSameOrigin(request);
  const db = getDb();
  const session = await readSession(db, tokenFrom(request));
  if (session) await logout(db, session, new URL(request.url).searchParams.get("everywhere") === "1");
  return json({ ok: true }, { headers: { "Set-Cookie": clearedCookie() } });
});
