"use client";

import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/catalog";
import { Field, readNumber, readPrice, readText, SaveBar } from "./Field";
import { send, useSave } from "./use-save";

type Offer = { serviceId: string; price: number | null; durationMin: number | null };
type Barber = { id: string; name: string; nameDative: string; grade: string; headline: string; experienceFrom: number; bio: string; approach: string; tags: string[]; sortOrder: number; services: Offer[] };
type Service = { id: string; name: string; price: number; durationMin: number; isActive: boolean };

export function BarberForm({ barber, services }: { barber?: Barber; services: Service[] }) {
  const router = useRouter();
  const save = useSave();
  const offers = new Map(barber?.services.map((offer) => [offer.serviceId, offer]));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      name: readText(data, "name"),
      nameDative: readText(data, "nameDative"),
      grade: readText(data, "grade"),
      headline: readText(data, "headline"),
      experienceFrom: readNumber(data, "experienceFrom"),
      bio: readText(data, "bio"),
      approach: readText(data, "approach"),
      tags: readText(data, "tags").split(",").map((tag) => tag.trim()).filter(Boolean),
      sortOrder: readNumber(data, "sortOrder"),
      services: services.filter(({ id }) => data.has(`on-${id}`)).map(({ id }) => ({ serviceId: id, price: readPrice(data, `price-${id}`), durationMin: readNumber(data, `minutes-${id}`) })),
    };
    void save.run(async () => {
      if (barber) await send("PUT", `barbers/${barber.id}`, body);
      else router.push(`/admin/barbers/${(await send<{ id: string }>("POST", "barbers", body)).id}`);
    });
  };

  return (
    <form onSubmit={submit} className="mt-6 max-w-3xl space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="name" label="Имя" required maxLength={40} defaultValue={barber?.name} error={save.fields.name} />
        <Field name="nameDative" label="К кому записаться" hint="Для кнопки «Записаться к Тимуру»" required maxLength={40} defaultValue={barber?.nameDative} error={save.fields.nameDative} />
        <Field name="grade" label="Уровень" placeholder="Старший барбер" required maxLength={40} defaultValue={barber?.grade} error={save.fields.grade} />
        <Field name="experienceFrom" label="Год начала работы" hint="Стаж на сайте считается сам" type="number" required min={1960} step={1} defaultValue={barber?.experienceFrom} error={save.fields.experienceFrom} />
      </div>
      <Field name="headline" label="Коротко о мастере" hint="Одна строка под именем" required maxLength={120} defaultValue={barber?.headline} error={save.fields.headline} />
      <Field name="bio" label="О мастере" rows={3} required maxLength={600} defaultValue={barber?.bio} error={save.fields.bio} />
      <Field name="approach" label="Подход к работе" rows={3} required maxLength={600} defaultValue={barber?.approach} error={save.fields.approach} />
      <div className="grid gap-6 sm:grid-cols-[1fr_12rem]">
        <Field name="tags" label="Специализация" hint="Через запятую, до 8" placeholder="Фейд, борода" defaultValue={barber?.tags.join(", ")} error={save.fields.tags} />
        <Field name="sortOrder" label="Порядок" hint="Меньше число, выше в списке" type="number" required min={0} max={999} step={1} defaultValue={barber?.sortOrder ?? 100} error={save.fields.sortOrder} />
      </div>

      <fieldset>
        <legend className="text-xl font-semibold">Услуги мастера</legend>
        <p className="mt-1 text-steel">Пустые цена и время означают обычные. Заполните, если у мастера они свои.</p>
        <ul className="mt-4">
          {services.map(({ id, name, price, durationMin, isActive }) => {
            const offer = offers.get(id);
            return (
              <li key={id} className="grid items-center gap-x-4 gap-y-2 border-t border-graphite py-3 sm:grid-cols-[1fr_10rem_8rem]">
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" name={`on-${id}`} defaultChecked={Boolean(offer)} className="size-5 accent-tonic" />
                  <span>
                    {name}
                    <span className="block text-steel">{isActive ? `${formatPrice(price)}, ${durationMin} минут` : "Услуга отключена"}</span>
                  </span>
                </label>
                <input name={`price-${id}`} type="number" min={1} max={20_000_000} step={1} defaultValue={offer?.price ? offer.price / 100 : ""} placeholder={String(price / 100)} aria-label={`${name}: своя цена, сум`} className="field" />
                <input name={`minutes-${id}`} type="number" min={5} max={600} step={5} defaultValue={offer?.durationMin ?? ""} placeholder={`${durationMin} мин`} aria-label={`${name}: своё время, минут`} className="field" />
              </li>
            );
          })}
        </ul>
      </fieldset>
      <SaveBar label={barber ? "Сохранить" : "Добавить мастера"} save={save} />
    </form>
  );
}
