import { removeWork } from "@/server/admin/barbers";
import { catalogRoute } from "@/server/admin/route";

export const DELETE = catalogRoute<{ id: string; imageId: string }>(async ({ db, userId, params }) => removeWork(db, userId, params.id, params.imageId));
