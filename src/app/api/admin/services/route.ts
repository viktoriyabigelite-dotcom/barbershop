import { serviceFields } from "@/server/admin/fields";
import { catalogRoute } from "@/server/admin/route";
import { createService } from "@/server/admin/services";
import { parse, readJson } from "@/server/http";

export const POST = catalogRoute(async ({ db, request, userId }) => createService(db, userId, parse(serviceFields, await readJson(request))));
