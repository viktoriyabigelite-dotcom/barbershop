import type { Barber, Service } from "@/lib/catalog";

export const STEPS = ["service", "barber", "time", "details", "confirm"] as const;
export type Step = (typeof STEPS)[number];

export const STEP_TITLES: Record<Step, string> = {
  service: "Что делаем?",
  barber: "К кому запишем?",
  time: "Когда удобно?",
  details: "Как вас записать?",
  confirm: "Всё верно?",
};

export type Payment = "onsite" | "telegram";
export type Contact = { name: string; phone: string; payment: Payment };

export type Choice = { service?: Service; barber?: Barber; date?: string; time?: string };
export type FullChoice = Required<Choice>;
