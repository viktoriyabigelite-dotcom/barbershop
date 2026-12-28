import { setBarberAccess } from "@/server/admin/barbers";
import { accessFields } from "@/server/admin/fields";
import { catalogRoute } from "@/server/admin/route";
import { parse, readJson } from "@/server/http";

export const PUT = catalogRoute<{ id: string }>(async ({ db, request, userId, params }) => setBarberAccess(db, userId, params.id, parse(accessFields, await readJson(request))));
