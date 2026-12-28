"use client";

import { useRef, useState, type FormEvent } from "react";
import { site } from "@/config/site";
import { normalizePhone, prettyPhone } from "./phone";
import type { Contact, Payment } from "./types";

type Props = { initial: Contact | null; onSubmit: (contact: Contact) => void };
type Errors = { name?: string; phone?: string };

const PAYMENTS: { value: Payment; title: string; text: string }[] = [
  { value: "onsite", title: "В барбершопе", text: "Картой или наличными после стрижки" },
  { value: "telegram", title: "В Telegram", text: "Бот пришлёт счёт, время держим 15 минут" },
];

export function StepDetails({ initial, onSubmit }: Props) {
  const [errors, setErrors] = useState<Errors>({});
  const name = useRef<HTMLInputElement>(null);
  const phone = useRef<HTMLInputElement>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const cleanName = String(data.get("name")).trim();
    const cleanPhone = normalizePhone(String(data.get("phone")));
    const next: Errors = {};
    if (cleanName.length < 2) next.name = "Напишите имя, хотя бы две буквы";
    if (!cleanPhone) next.phone = "Номер неполный. Пример: +998 90 123-45-67";
    setErrors(next);
    if (next.name) return name.current?.focus();
    if (!cleanPhone) return phone.current?.focus();
    onSubmit({ name: cleanName, phone: cleanPhone, payment: data.get("payment") === "telegram" ? "telegram" : "onsite" });
  };

  return (
    <form noValidate onSubmit={submit} className="max-w-xl space-y-7">
      <div>
        <label htmlFor="name" className="mb-2 block">
          Имя
        </label>
        <input ref={name} id="name" name="name" autoComplete="given-name" maxLength={60} defaultValue={initial?.name} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} className="field" />
        {errors.name && (
          <p id="name-error" className="field-error">
            {errors.name}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="phone" className="mb-2 block">
          Телефон
        </label>
        <input
          ref={phone}
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={24}
          placeholder="+998 90 123-45-67"
          defaultValue={initial ? prettyPhone(initial.phone) : ""}
          onBlur={(event) => {
            const clean = normalizePhone(event.target.value);
            if (clean) event.target.value = prettyPhone(clean);
          }}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? "phone-error" : "phone-hint"}
          className="field"
        />
        {errors.phone ? (
          <p id="phone-error" className="field-error">
            {errors.phone}
          </p>
        ) : (
          <p id="phone-hint" className="mt-2 text-steel">
            Позвоним, только если что-то изменится.
          </p>
        )}
      </div>
      {/* Счёт присылает бот. Пока его нет (Шаг 9), оплатить онлайн нельзя и выбирать не из чего. */}
      <fieldset hidden={!site.telegramBot}>
        <legend className="mb-2">Где удобнее оплатить?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PAYMENTS.map((payment) => (
            <label key={payment.value} className="choice">
              <input type="radio" name="payment" value={payment.value} defaultChecked={(initial?.payment ?? "onsite") === payment.value} className="sr-only" />
              <span className="block text-lg font-semibold">{payment.title}</span>
              <span>{payment.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn cursor-pointer">
        Проверить запись
      </button>
    </form>
  );
}
