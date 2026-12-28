import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import sharp from "sharp";
import { BookingError } from "../booking/errors";

/** Загрузка фото (spec.md, раздел 7). Адрес файла всегда создаёт сервер, из запроса он не принимается. */
const MAX_BYTES = 4 * 1024 * 1024;
const MIN_SIDE = 400;
const MAX_PIXELS = 60_000_000;
const FORMATS = ["jpeg", "png", "webp"];
const BLOB_HOST = ".public.blob.vercel-storage.com";

/** Портрет обрезается под полосы 3:4, остальные фото только уменьшаются. */
export type PhotoShape = "portrait" | "free";

const refuse = (message: string) => new BookingError("VALIDATION", message, { fields: [{ field: "photo", message }] });

export async function readPhotoForm(request: Request) {
  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!form || !(photo instanceof File) || photo.size === 0) throw refuse("Выберите фото");
  return { photo, form };
}

/** Тип определяется по содержимому, а не по имени. Новый файл не содержит геометки и других скрытых данных. */
export async function preparePhoto(file: File, shape: PhotoShape) {
  if (file.size > MAX_BYTES) throw refuse("Фото больше 4 МБ");
  const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: MAX_PIXELS });
  const meta = await source.metadata().catch(() => null);
  if (!meta || !FORMATS.includes(meta.format)) throw refuse("Подойдут только фото JPEG, PNG или WebP");
  if (Math.min(meta.width, meta.height) < MIN_SIDE) throw refuse(`Фото слишком маленькое: нужно от ${MIN_SIDE} точек по короткой стороне`);
  const upright = source.autoOrient();
  const sized = shape === "portrait" ? upright.resize(900, 1200, { fit: "cover", position: "attention" }) : upright.resize(1600, 1600, { fit: "inside", withoutEnlargement: true });
  return sized
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => {
      throw refuse("Файл повреждён, выберите другое фото");
    });
}

async function store(bytes: Buffer) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) throw new BookingError("BUSY", "Хранилище фото ещё не подключено: нужен ключ BLOB_READ_WRITE_TOKEN");
  const { url } = await put(`photos/${randomUUID()}.webp`, bytes, { access: "public", contentType: "image/webp" });
  return url;
}

/** Удаляет только загруженные файлы: рисунки из public/art общие. Лишний файл в хранилище не повод показывать ошибку. */
export async function discardPhoto(url: string | null) {
  if (!url || !URL.canParse(url) || !new URL(url).hostname.endsWith(BLOB_HOST)) return;
  await del(url).catch((error: unknown) => console.error("Не удалось удалить фото", error));
}

/** save записывает новый адрес в базу и возвращает прежний. Если запись не удалась, новый файл убирается. */
export async function replacePhoto(file: File, shape: PhotoShape, save: (url: string) => Promise<string | null>) {
  const url = await store(await preparePhoto(file, shape));
  let previous: string | null;
  try {
    previous = await save(url);
  } catch (error) {
    await discardPhoto(url);
    throw error;
  }
  await discardPhoto(previous);
  return url;
}
