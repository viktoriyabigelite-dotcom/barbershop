"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, request, WRITE_TIMEOUT_MS } from "@/lib/api";

type Method = "POST" | "PUT" | "PATCH" | "DELETE";
type State = { status: "idle" | "saving" | "saved" | "failed"; error?: string; fields: Record<string, string> };

export function send<T>(method: Method, path: string, body?: object | FormData) {
  const isForm = body instanceof FormData;
  return request<T>(`/api/admin/${path}`, {
    method,
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
    ...(body && !isForm && { headers: { "Content-Type": "application/json" } }),
    ...(body && { body: isForm ? body : JSON.stringify(body) }),
  });
}

/** Ошибки сервера по полям формы: { name: "Заполните поле «Имя»" }. */
function fieldErrors(error: unknown) {
  const details = error instanceof ApiError ? (error.details as { fields?: { field: string; message: string }[] } | undefined) : undefined;
  return Object.fromEntries((details?.fields ?? []).map(({ field, message }) => [field, message]));
}

/** Одно сохранение за раз: состояние кнопки, ошибка и обновление данных страницы. */
export function useSave() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "idle", fields: {} });
  const run = async (work: () => Promise<void>) => {
    if (state.status === "saving") return;
    setState({ status: "saving", fields: {} });
    try {
      await work();
      setState({ status: "saved", fields: {} });
      router.refresh();
    } catch (error) {
      const message = error instanceof ApiError || error instanceof PhotoError ? error.message : "Нет связи с сервером. Обновите страницу и проверьте, сохранилась ли правка.";
      setState({ status: "failed", error: message, fields: fieldErrors(error) });
    }
  };
  return { ...state, saving: state.status === "saving", run };
}

/** Понятная причина, по которой фото не удалось подготовить в браузере. */
export class PhotoError extends Error {}

const UPLOAD_LIMIT = 3.5 * 1024 * 1024;
const LONG_SIDE = 2400;

/** Снимки с телефона часто больше лимита загрузки: уменьшаем их ещё в браузере. */
export async function photoForm(file: File) {
  const form = new FormData();
  form.set("photo", file.size > UPLOAD_LIMIT ? await shrink(file) : file);
  return form;
}

async function shrink(file: File) {
  const image = await createImageBitmap(file).catch(() => {
    throw new PhotoError("Браузер не смог открыть это фото. Сохраните его в JPEG и попробуйте ещё раз.");
  });
  const scale = Math.min(1, LONG_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new PhotoError("Не удалось уменьшить фото. Выберите файл меньше 4 МБ.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
