import { activeField, serviceFields } from "@/server/admin/fields";
import { catalogRoute } from "@/server/admin/route";
import { setServiceActive, updateService } from "@/server/admin/services";
import { parse, readJson } from "@/server/http";

type Params = { id: string };

export const PUT = catalogRoute<Params>(async ({ db, request, userId, params }) => updateService(db, userId, params.id, parse(serviceFields, await readJson(request))));

export const PATCH = catalogRoute<Params>(async ({ db, request, userId, params }) => setServiceActive(db, userId, params.id, parse(activeField, await readJson(request)).isActive));
