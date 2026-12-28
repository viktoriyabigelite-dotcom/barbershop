import { readPhotoForm } from "@/server/admin/photos";
import { catalogRoute } from "@/server/admin/route";
import { removeServicePhoto, setServicePhoto } from "@/server/admin/services";

type Params = { id: string };

export const PUT = catalogRoute<Params>(async ({ db, request, userId, params }) => setServicePhoto(db, userId, params.id, (await readPhotoForm(request)).photo));

export const DELETE = catalogRoute<Params>(async ({ db, userId, params }) => removeServicePhoto(db, userId, params.id));
