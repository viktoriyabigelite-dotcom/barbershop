"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchNearest } from "@/lib/api";
import { toMinutes } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import type { NearestDays } from "@/server/booking/availability";
import { CLIENT_LEAD_MIN } from "@/server/booking/slots";

/** Ближайшее время мастеров. barbers: undefined, пока грузится, null, если загрузить не удалось. */
export function useNearest(service?: string) {
  const now = useNow();
  const [loaded, setLoaded] = useState<{ service?: string; barbers: NearestDays[] | null } | null>(null);

  useEffect(() => {
    let live = true;
    const save = (barbers: NearestDays[] | null) => live && setLoaded({ service, barbers });
    fetchNearest(service).then(save, () => save(null));
    return () => {
      live = false;
    };
  }, [service]);

  const barbers = useMemo(() => {
    if (!now || !loaded || loaded.service !== service) return undefined;
    // Страница может быть открыта долго: прошедшее время убираем без нового запроса.
    const upcoming = (date: string) => (time: string) => date > now.date || (date === now.date && toMinutes(time) >= now.minutes + CLIENT_LEAD_MIN);
    return (
      loaded.barbers?.map(({ barber, name, days }) => ({
        barber,
        name,
        days: days.map(({ date, times }) => ({ date, times: times.filter(upcoming(date)) })).filter(({ times }) => times.length > 0),
      })) ?? null
    );
  }, [now, loaded, service]);

  return { today: now?.date ?? "", barbers };
}
