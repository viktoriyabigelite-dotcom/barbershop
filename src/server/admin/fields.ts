import { z } from "zod";
import { shopNow } from "@/lib/time";
import { MIN_PASSWORD } from "../auth/service";

/** Правила для данных из админки. Границы совпадают с проверками в базе. */
const text = (label: string, max: number) =>
  z.string({ error: `Заполните поле «${label}»` }).trim().min(1, { error: `Заполните поле «${label}»` }).max(max, { error: `Поле «${label}»: не больше ${max} символов` });
const whole = (error: string, min: number, max: number) => z.int({ error }).min(min, { error }).max(max, { error });

/** До 20 млн сум: больше не помещается в целое число тийинов. */
const price = whole("Цена: от 1 до 20 000 000 сум", 100, 2_000_000_000);
const durationMin = whole("Длительность: от 5 до 600 минут", 5, 600).multipleOf(5, { error: "Длительность должна делиться на 5 минут" });
const sortOrder = whole("Порядок: число от 0 до 999", 0, 999);

export const barberFields = z.object({
  name: text("Имя", 40),
  nameDative: text("К кому записаться", 40),
  grade: text("Уровень", 40),
  headline: text("Коротко о мастере", 120),
  experienceFrom: z.int({ error: "Укажите год начала работы" }).refine((year) => year >= 1960 && year <= Number(shopNow().date.slice(0, 4)), { error: "Проверьте год начала работы" }),
  bio: text("О мастере", 600),
  approach: text("Подход к работе", 600),
  tags: z.array(text("Специализация", 40)).max(8, { error: "Специализаций не больше 8" }),
  sortOrder,
  services: z
    .array(z.object({ serviceId: z.uuid(), price: price.nullable(), durationMin: durationMin.nullable() }))
    .max(200)
    .refine((items) => new Set(items.map((item) => item.serviceId)).size === items.length, { error: "Услуга указана дважды" }),
});
export type BarberFields = z.infer<typeof barberFields>;

export const serviceFields = z.object({
  name: text("Название", 60),
  category: text("Категория", 60),
  description: text("Описание", 400),
  price,
  durationMin,
  sortOrder,
  imageAlt: z.string().trim().max(200, { error: "Описание фото: не больше 200 символов" }),
});
export type ServiceFields = z.infer<typeof serviceFields>;

export const accessFields = z.object({
  login: text("Логин", 60).regex(/^[A-Za-z0-9._-]+$/, { error: "Логин: латинские буквы, цифры, точка, дефис" }),
  password: z.string({ error: "Введите пароль" }).min(MIN_PASSWORD, { error: `Пароль: не короче ${MIN_PASSWORD} символов` }).max(200, { error: "Пароль слишком длинный" }),
});

export const activeField = z.object({ isActive: z.boolean() });
export const photoAlt = text("Подпись к фото", 200);
export const galleryFields = z.object({ images: z.array(z.object({ id: z.uuid(), alt: photoAlt })).max(100) });
