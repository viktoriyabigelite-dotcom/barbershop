import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Онлайн-запись", robots: { index: false } };

/** Временная страница. Пошаговая запись появится на Шаге 2. */
export default function BookingPage() {
  return (
    <main className="gutter flex min-h-svh flex-col items-start justify-center gap-6">
      <h1 className="display text-[clamp(3.5rem,11vw,9rem)]">Запись скоро откроется</h1>
      <p className="max-w-[46ch] text-lg text-steel">Пока записываем по телефону. Назовите услугу и удобное время.</p>
      <div className="flex flex-wrap items-center gap-6">
        <a className="btn" href={site.phoneHref}>
          Позвонить
        </a>
        <Link className="link" href="/">
          Вернуться на главную
        </Link>
      </div>
    </main>
  );
}
