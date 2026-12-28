"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { Field, Notice, readText } from "./Field";
import { PHOTO_TYPES } from "./PhotoEditor";
import { photoForm, send, useSave } from "./use-save";

type Work = { id: string; url: string; alt: string };

export function GalleryEditor({ barberId, initial }: { barberId: string; initial: Work[] }) {
  const save = useSave();
  const [works, setWorks] = useState(initial);
  /** Подписи и порядок ещё не отправлены на сервер. */
  const [changed, setChanged] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const path = `barbers/${barberId}/portfolio`;

  const edit = (next: Work[]) => {
    setWorks(next);
    setChanged(true);
  };
  const move = (index: number, step: number) => {
    const next = [...works];
    const [work] = next.splice(index, 1);
    if (work) next.splice(index + step, 0, work);
    edit(next);
  };
  const saveOrder = async (items: Work[]) => {
    const result = await send<{ works: Work[] }>("PUT", path, { images: items.map(({ id, alt }) => ({ id, alt })) });
    setWorks(result.works);
    setChanged(false);
  };

  /** Сначала сохраняем правки подписей: ответ на загрузку и удаление приносит список заново. */
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("photo");
    if (!(file instanceof File) || file.size === 0) return;
    void save.run(async () => {
      if (changed) await saveOrder(works);
      const body = await photoForm(file);
      body.set("alt", readText(data, "alt"));
      setWorks((await send<{ works: Work[] }>("POST", path, body)).works);
      form.reset();
    });
  };
  const remove = (id: string) =>
    void save.run(async () => {
      if (changed) await saveOrder(works);
      setWorks((await send<{ works: Work[] }>("DELETE", `${path}/${id}`)).works);
      setRemoving(null);
    });

  return (
    <div className="mt-4 max-w-3xl">
      {works.length === 0 && <p className="text-steel">Работ пока нет. Блок «Работы» на странице мастера появится после первой.</p>}
      <ul>
        {works.map((work, index) => (
          <li key={work.id} className="flex flex-wrap items-center gap-4 border-t border-graphite py-3">
            <Image src={work.url} alt="" width={90} height={110} className="h-28 w-23 bg-graphite object-cover" />
            <input
              value={work.alt}
              maxLength={200}
              aria-label={`Подпись к фото ${index + 1}`}
              onChange={(event) => edit(works.map((item) => (item.id === work.id ? { ...item, alt: event.target.value } : item)))}
              className="field min-w-52 flex-1"
            />
            <span className="flex items-center gap-2">
              <button type="button" disabled={index === 0 || save.saving} className="icon-button disabled:cursor-default disabled:opacity-30" aria-label={`Фото ${index + 1}: выше`} onClick={() => move(index, -1)}>
                ↑
              </button>
              <button type="button" disabled={index === works.length - 1 || save.saving} className="icon-button disabled:cursor-default disabled:opacity-30" aria-label={`Фото ${index + 1}: ниже`} onClick={() => move(index, 1)}>
                ↓
              </button>
              {removing === work.id ? (
                <button type="button" disabled={save.saving} className="btn btn-small cursor-pointer" onClick={() => remove(work.id)}>
                  Точно удалить?
                </button>
              ) : (
                <button type="button" disabled={save.saving} className="link cursor-pointer px-2 py-2" aria-label={`Фото ${index + 1}: удалить`} onClick={() => setRemoving(work.id)}>
                  Удалить
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {changed && (
        <button type="button" disabled={save.saving} className="btn btn-small mt-3 cursor-pointer" onClick={() => void save.run(() => saveOrder(works))}>
          Сохранить подписи и порядок
        </button>
      )}
      <form onSubmit={add} className="mt-6 grid items-end gap-4 border-t border-graphite pt-6 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor="work-photo" className="mb-2 block">
            Новая работа
          </label>
          <input id="work-photo" name="photo" type="file" required accept={PHOTO_TYPES} className="field cursor-pointer text-base" />
        </div>
        <Field name="alt" label="Подпись" placeholder="Фейд с пробором" required maxLength={200} />
        <button type="submit" disabled={save.saving} className="btn cursor-pointer disabled:cursor-wait disabled:opacity-60">
          {save.saving ? "Загружаем…" : "Добавить"}
        </button>
      </form>
      <div className="mt-3">
        <Notice save={save} />
      </div>
    </div>
  );
}
