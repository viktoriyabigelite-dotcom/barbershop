"use client";

import { useState } from "react";
import type { Barber } from "@/lib/catalog";
import { addDays, dayLabel, dayLong, dayNumber, monthShort, shopNow, toMinutes, weekdayShort } from "@/lib/time";
import type { DaySlots } from "@/server/booking/availability";
import { CLIENT_HORIZON_DAYS } from "@/server/booking/slots";
import type { Notice } from "./BookingFlow";

type Props = {
  barber: Barber;
  minutes: number;
  /** undefined, пока грузится, null, если загрузить не удалось. */
  days?: DaySlots[] | null;
  initialDate?: string;
  selectedTime?: string;
  notice: Notice;
  onRetry: () => void;
  onPick: (date: string, time: string) => void;
  onOtherBarber: () => void;
};

const noticeText = (notice: NonNullable<Notice>, minutes: number) =>
  ({
    taken: "Это время только что заняли. Мы обновили список, выберите другое.",
    closed: "Мастер в этот день уже не работает. Выберите другой день.",
    unfit: `Выбранное время не подходит: услуге нужно ${minutes} минут подряд. Выберите другое.`,
  })[notice];

const PARTS = [
  { title: "Утро", from: 0, to: 12 * 60 },
  { title: "День", from: 12 * 60, to: 17 * 60 },
  { title: "Вечер", from: 17 * 60, to: 24 * 60 },
];

export function StepTime({ barber, minutes, days, initialDate, selectedTime, notice, onRetry, onPick, onOtherBarber }: Props) {
  const [today] = useState(() => shopNow().date);
  const [picked, setPicked] = useState(initialDate);
  const free = days?.filter(({ times }) => times.length > 0) ?? [];
  const date = picked ?? free[0]?.date ?? today;
  const nearest = free.find((day) => day.date > date) ?? free[0];
  const calendar = Array.from({ length: CLIENT_HORIZON_DAYS + 1 }, (_, i) => addDays(today, i)).map((value) => ({ value, info: days?.find((day) => day.date === value) }));
  const current = days?.find((day) => day.date === date);

  return (
    <div>
      {notice && (
        <p role="alert" className="mb-8 border-2 border-tonic px-5 py-4 text-lg">
          {noticeText(notice, minutes)}
        </p>
      )}
      <div role="group" aria-label="Дата" className="-mx-5 flex gap-2 overflow-x-auto px-5 pt-1 pb-3 [scrollbar-width:thin] md:mx-0 md:px-1">
        {calendar.map(({ value, info }) => (
          <button
            key={value}
            type="button"
            onClick={() => setPicked(value)}
            aria-pressed={value === date}
            aria-label={`${dayLong(value)}${!info || info.times.length > 0 ? "" : info.isWorking ? ", всё занято" : ", выходной"}`}
            className={`day ${info?.times.length === 0 ? "day-off" : ""}`}
          >
            <span className="text-sm">{weekdayShort(value)}</span>
            <span className="display text-4xl">{dayNumber(value)}</span>
            <span className="text-sm">{monthShort(value)}</span>
          </button>
        ))}
      </div>

      <div className="mt-8 min-h-80" aria-live="polite" aria-busy={days === undefined}>
        <h3 className="mb-5 text-xl">
          {dayLabel(date, today)}, {barber.name}
        </h3>
        {days === undefined && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
            <span className="sr-only">Загружаем свободное время</span>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="slot-skeleton" style={{ animationDelay: `${i * 60}ms` }} />
            ))}
          </div>
        )}
        {days === null && (
          <div>
            <p className="text-lg">Не удалось загрузить время. Проверьте интернет и попробуйте ещё раз.</p>
            <button type="button" className="btn mt-5 cursor-pointer" onClick={onRetry}>
              Загрузить снова
            </button>
          </div>
        )}
        {days && !current?.times.length && (
          <div>
            <p className="text-lg">{free.length === 0 ? "На ближайший месяц всё занято." : current?.isWorking ? "На этот день всё занято." : `В этот день ${barber.name} не работает.`}</p>
            <div className="mt-5 flex flex-wrap items-center gap-6">
              {nearest && (
                <button type="button" className="btn cursor-pointer" onClick={() => setPicked(nearest.date)}>
                  Ближайший свободный день
                </button>
              )}
              <button type="button" className="link cursor-pointer py-2" onClick={onOtherBarber}>
                Другой мастер
              </button>
            </div>
          </div>
        )}
        {current && current.times.length > 0 && (
          <div className="space-y-7">
            {PARTS.map((part) => ({ ...part, slots: current.times.filter((time) => toMinutes(time) >= part.from && toMinutes(time) < part.to) }))
              .filter((part) => part.slots.length > 0)
              .map((part) => (
                <section key={part.title} aria-label={part.title}>
                  <h4 className="mb-3 text-steel">{part.title}</h4>
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                    {part.slots.map((time) => (
                      <li key={time}>
                        <button type="button" onClick={() => onPick(date, time)} aria-pressed={date === initialDate && time === selectedTime} className="slot">
                          {time}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
