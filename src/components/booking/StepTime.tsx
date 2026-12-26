"use client";

import { useEffect, useState } from "react";
import type { Barber, Service } from "@/data/demo";
import { getSlots, HORIZON_DAYS, isDayOff, nextSlot } from "@/lib/demo-booking";
import { addDays, dayLabel, dayLong, dayNumber, monthShort, shopNow, toMinutes, weekdayShort } from "@/lib/time";
import type { Notice } from "./BookingFlow";

type Props = {
  barber: Barber;
  service: Service;
  initialDate?: string;
  selectedTime?: string;
  notice: Notice;
  failFirst: boolean;
  onPick: (date: string, time: string) => void;
  onOtherBarber: () => void;
};

type Loaded = { key: string; slots: string[] | null };

const PARTS = [
  { title: "Утро", from: 0, to: 12 * 60 },
  { title: "День", from: 12 * 60, to: 17 * 60 },
  { title: "Вечер", from: 17 * 60, to: 24 * 60 },
];

export function StepTime({ barber, service, initialDate, selectedTime, notice, failFirst, onPick, onOtherBarber }: Props) {
  const [today] = useState(() => shopNow().date);
  const [date, setDate] = useState(() => initialDate ?? nextSlot(barber, service.minutes, shopNow())?.date ?? today);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = `${date}|${attempt}`;
  const current = loaded?.key === key ? loaded : null;
  const off = isDayOff(barber, date);
  const days = Array.from({ length: HORIZON_DAYS }, (_, i) => addDays(today, i));

  useEffect(() => {
    let live = true;
    const save = (slots: string[] | null) => live && setLoaded({ key, slots });
    getSlots(barber, date, service.minutes, shopNow(), failFirst && attempt === 0).then(save, () => save(null));
    return () => {
      live = false;
    };
  }, [barber, date, service.minutes, failFirst, attempt, key]);

  const nearest = () => {
    const slot = nextSlot(barber, service.minutes, shopNow());
    if (slot) setDate(slot.date);
  };

  return (
    <div>
      {notice && (
        <p role="alert" className="mb-8 border-2 border-tonic px-5 py-4 text-lg">
          {notice === "taken" ? "Это время только что заняли. Мы обновили список, выберите другое." : `Для этой услуги нужно ${service.minutes} минут, выбранное время не подходит. Выберите другое.`}
        </p>
      )}
      <div role="group" aria-label="Дата" className="-mx-5 flex gap-2 overflow-x-auto px-5 pt-1 pb-3 [scrollbar-width:thin] md:mx-0 md:px-1">
        {days.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => setDate(day)}
            aria-pressed={day === date}
            aria-label={`${dayLong(day)}${isDayOff(barber, day) ? ", выходной" : ""}`}
            className={`day ${isDayOff(barber, day) ? "day-off" : ""}`}
          >
            <span className="text-sm">{weekdayShort(day)}</span>
            <span className="display text-4xl">{dayNumber(day)}</span>
            <span className="text-sm">{monthShort(day)}</span>
          </button>
        ))}
      </div>

      <div className="mt-8 min-h-80" aria-live="polite" aria-busy={!current}>
        <h3 className="mb-5 text-xl">
          {dayLabel(date, today)}, {barber.name}
        </h3>
        {!current && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
            <span className="sr-only">Загружаем свободное время</span>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="slot-skeleton" style={{ animationDelay: `${i * 60}ms` }} />
            ))}
          </div>
        )}
        {current && !current.slots && (
          <div>
            <p className="text-lg">Не удалось загрузить время. Проверьте интернет и попробуйте ещё раз.</p>
            <button type="button" className="btn mt-5 cursor-pointer" onClick={() => setAttempt((count) => count + 1)}>
              Загрузить снова
            </button>
          </div>
        )}
        {current?.slots?.length === 0 && (
          <div>
            <p className="text-lg">{off ? `В этот день ${barber.name} не работает.` : "На этот день всё занято."}</p>
            <div className="mt-5 flex flex-wrap items-center gap-6">
              <button type="button" className="btn cursor-pointer" onClick={nearest}>
                Ближайший свободный день
              </button>
              <button type="button" className="link cursor-pointer py-2" onClick={onOtherBarber}>
                Другой мастер
              </button>
            </div>
          </div>
        )}
        {current?.slots && current.slots.length > 0 && (
          <div className="space-y-7">
            {PARTS.map((part) => ({ ...part, slots: current.slots?.filter((time) => toMinutes(time) >= part.from && toMinutes(time) < part.to) ?? [] }))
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
