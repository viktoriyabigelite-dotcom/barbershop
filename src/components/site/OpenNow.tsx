"use client";

import { weekday } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { closingMinutes, OPENING_MINUTES } from "@/config/site";

export function OpenNow() {
  const now = useNow();
  if (!now) return <span className="invisible">Сейчас открыто</span>;
  const open = now.minutes >= OPENING_MINUTES && now.minutes < closingMinutes(weekday(now.date));
  return <span className={open ? "text-tonic" : "text-steel"}>{open ? "Сейчас открыто" : "Сейчас закрыто"}</span>;
}
