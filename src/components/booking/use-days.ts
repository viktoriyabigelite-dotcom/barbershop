"use client";

import { useEffect, useState } from "react";
import { fetchDays, type Alternatives } from "@/lib/api";
import type { DaySlots } from "@/server/booking/availability";

/** Свободное время мастера на все дни записи. days: undefined, пока грузится, null, если загрузить не удалось. */
export function useDays(barber?: string, service?: string) {
  const key = `${barber}|${service}`;
  const [loaded, setLoaded] = useState<{ key: string; days: DaySlots[] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!barber || !service) return;
    let live = true;
    fetchDays(barber, service).then(
      (days) => live && setLoaded({ key, days }),
      // Не удалось только обновить: прежний список остаётся, время всё равно проверит сервер.
      () => live && setLoaded((old) => (old?.key === key && old.days ? old : { key, days: null })),
    );
    return () => {
      live = false;
    };
  }, [barber, service, key, attempt]);

  return {
    days: loaded?.key === key ? loaded.days : undefined,
    /** Уже показанный список виден, пока грузится новый. */
    reload() {
      setLoaded((old) => (old?.days ? old : null));
      setAttempt((count) => count + 1);
    },
    /** Отказ 409 уже несёт свежее время этого дня. */
    apply({ date, times }: Alternatives) {
      setLoaded((old) => old && { ...old, days: old.days?.map((day) => (day.date === date ? { ...day, times } : day)) ?? null });
    },
  };
}
