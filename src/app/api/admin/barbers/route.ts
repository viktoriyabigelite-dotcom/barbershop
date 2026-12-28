import { createBarber } from "@/server/admin/barbers";
import { barberFields } from "@/server/admin/fields";
import { catalogRoute } from "@/server/admin/route";
import { parse, readJson } from "@/server/http";

export const POST = catalogRoute(async ({ db, request, userId }) => createBarber(db, userId, parse(barberFields, await readJson(request))));
