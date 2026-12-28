"use client";

import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Field, readNumber, readPrice, readText, SaveBar } from "./Field";
import { send, useSave } from "./use-save";

type Service = { id: string; name: string; category: string; description: string; price: number; durationMin: number; sortOrder: number; imageAlt: string | null };

export function ServiceForm({ service, categories }: { service?: Service; categories: string[] }) {
  const router = useRouter();
  const save = useSave();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      name: readText(data, "name"),
      category: readText(data, "category"),
      description: readText(data, "description"),
      price: readPrice(data, "price"),
      durationMin: readNumber(data, "durationMin"),
      sortOrder: readNumber(data, "sortOrder"),
      imageAlt: readText(data, "imageAlt"),
    };
    void save.run(async () => {
      if (service) await send("PUT", `services/${service.id}`, body);
      else router.push(`/admin/services/${(await send<{ id: string }>("POST", "services", body)).id}`);
    });
  };

  return (
    <form onSubmit={submit} className="mt-6 max-w-3xl space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="name" label="Название" required maxLength={60} defaultValue={service?.name} error={save.fields.name} />
        <Field name="category" label="Категория" hint="Выберите из списка или напишите новую" list="categories" required maxLength={60} defaultValue={service?.category} error={save.fields.category} />
      </div>
      <datalist id="categories">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
      <Field name="description" label="Описание" rows={3} required maxLength={400} defaultValue={service?.description} error={save.fields.description} />
      <div className="grid gap-6 sm:grid-cols-3">
        <Field
          name="price"
          label="Цена, сум"
          hint="Оплата в Telegram возможна примерно от 13 000 сум"
          type="number"
          required
          min={1}
          max={20_000_000}
          step={1}
          defaultValue={service && service.price / 100}
          error={save.fields.price}
        />
        <Field name="durationMin" label="Длительность, минут" type="number" required min={5} max={600} step={5} defaultValue={service?.durationMin} error={save.fields.durationMin} />
        <Field name="sortOrder" label="Порядок в категории" hint="Меньше число, выше в списке" type="number" required min={0} max={999} step={1} defaultValue={service?.sortOrder ?? 100} error={save.fields.sortOrder} />
      </div>
      <Field name="imageAlt" label="Что на фото" hint="Для незрячих посетителей и поиска" maxLength={200} defaultValue={service?.imageAlt ?? ""} error={save.fields.imageAlt} />
      <SaveBar label={service ? "Сохранить" : "Добавить услугу"} save={save} />
    </form>
  );
}
