import { addWork, saveWorks } from "@/server/admin/barbers";
import { galleryFields, photoAlt } from "@/server/admin/fields";
import { readPhotoForm } from "@/server/admin/photos";
import { catalogRoute } from "@/server/admin/route";
import { parse, readJson } from "@/server/http";

type Params = { id: string };

export const POST = catalogRoute<Params>(async ({ db, request, userId, params }) => {
  const { photo, form } = await readPhotoForm(request);
  return addWork(db, userId, params.id, photo, parse(photoAlt, form.get("alt")));
});

export const PUT = catalogRoute<Params>(async ({ db, request, userId, params }) => saveWorks(db, userId, params.id, parse(galleryFields, await readJson(request)).images));
