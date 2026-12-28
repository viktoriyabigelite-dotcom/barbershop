import { setBarberActive, updateBarber } from "@/server/admin/barbers";
import { activeField, barberFields } from "@/server/admin/fields";
import { catalogRoute } from "@/server/admin/route";
import { parse, readJson } from "@/server/http";

type Params = { id: string };

export const PUT = catalogRoute<Params>(async ({ db, request, userId, params }) => updateBarber(db, userId, params.id, parse(barberFields, await readJson(request))));

export const PATCH = catalogRoute<Params>(async ({ db, request, userId, params }) => setBarberActive(db, userId, params.id, parse(activeField, await readJson(request)).isActive));
