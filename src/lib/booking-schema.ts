import { z } from "zod";
import { normalizePhone } from "@/components/booking/phone";
import { addDays } from "./time";

/** Проверка данных записи: одна и та же для API и формы на сайте. */
export const MAX_SLOT_DAYS = 31;

const slug = (error: string) => z.string({ error }).regex(/^[a-z0-9-]{1,100}$/, { error });
const barber = slug("Выберите мастера");
const service = slug("Выберите услугу");
const date = z.iso.date({ error: "Дата нужна в виде ГГГГ-ММ-ДД" });

export const slotsQuery = z
  .object({ barber, service, from: date, to: date.optional() })
  .transform(({ to, ...query }) => ({ ...query, to: to ?? query.from }))
  .refine(({ from, to }) => from <= to && to < addDays(from, MAX_SLOT_DAYS), { path: ["to"], error: `Период: от 1 до ${MAX_SLOT_DAYS} дней` });

export const nearestQuery = z.object({ service: service.optional() });

export const bookingRequest = z.object({
  barber,
  service,
  date,
  time: z.string({ error: "Выберите время" }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Выберите время" }),
  name: z.string({ error: "Укажите имя" }).trim().min(1, { error: "Укажите имя" }).max(80, { error: "Имя слишком длинное" }),
  phone: z.string({ error: "Укажите телефон" }).max(40, { error: "Укажите полный номер" }).transform((value, context) => {
    const phone = normalizePhone(value);
    if (phone) return phone;
    context.addIssue({ code: "custom", message: "Укажите полный номер" });
    return z.NEVER;
  }),
  paymentMode: z.enum(["ONLINE", "ON_SITE"], { error: "Выберите способ оплаты" }),
});

export const idempotencyKey = z.uuid({ error: "Нужен заголовок Idempotency-Key в виде UUID" });
