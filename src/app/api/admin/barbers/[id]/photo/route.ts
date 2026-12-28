import { setBarberPhoto } from "@/server/admin/barbers";
import { readPhotoForm } from "@/server/admin/photos";
import { catalogRoute } from "@/server/admin/route";

export const PUT = catalogRoute<{ id: string }>(async ({ db, request, userId, params }) => setBarberPhoto(db, userId, params.id, (await readPhotoForm(request)).photo));
