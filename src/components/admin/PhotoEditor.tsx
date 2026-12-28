"use client";

import { useState, type ChangeEvent } from "react";
import Image from "next/image";
import { Notice } from "./Field";
import { photoForm, send, useSave } from "./use-save";

export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

type Props = { path: string; url: string | null; alt: string; hint: string; removable?: boolean };

/** Одно фото: портрет мастера или снимок услуги. Сохраняется сразу после выбора файла. */
export function PhotoEditor({ path, url, alt, hint, removable = false }: Props) {
  const save = useSave();
  const [current, setCurrent] = useState(url);

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void save.run(async () => setCurrent((await send<{ url: string }>("PUT", path, await photoForm(file))).url));
  };
  const remove = () =>
    void save.run(async () => {
      await send("DELETE", path);
      setCurrent(null);
    });

  return (
    <div className="mt-4 flex flex-wrap items-start gap-6">
      <div className="relative h-60 w-45 shrink-0 bg-graphite">
        {current ? <Image src={current} alt={alt} fill sizes="12rem" className="object-cover" /> : <p className="grid h-full place-items-center text-steel">Фото нет</p>}
      </div>
      <div className="max-w-[46ch]">
        <p className="text-steel">{hint}</p>
        <div className="mt-4 flex flex-wrap items-center gap-6">
          <label className={`btn btn-small focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-tonic ${save.saving ? "cursor-wait opacity-60" : "cursor-pointer"}`}>
            {save.saving ? "Загружаем…" : current ? "Заменить фото" : "Загрузить фото"}
            <input type="file" accept={PHOTO_TYPES} disabled={save.saving} onChange={pick} className="sr-only" />
          </label>
          {removable && current && (
            <button type="button" disabled={save.saving} className="link cursor-pointer py-2" onClick={remove}>
              Убрать фото
            </button>
          )}
        </div>
        <div className="mt-3">
          <Notice save={save} />
        </div>
      </div>
    </div>
  );
}
