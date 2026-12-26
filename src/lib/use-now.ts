"use client";

import { useMemo, useSyncExternalStore } from "react";
import { shopNow, type Moment } from "./time";

const MINUTE = 60_000;
const subscribe = (notify: () => void) => {
  const timer = setInterval(notify, 15_000);
  return () => clearInterval(timer);
};

/** Текущее время в барбершопе. На сервере null: страница статическая и «сейчас» не знает. */
export function useNow(): Moment | null {
  const minute = useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / MINUTE),
    () => null,
  );
  return useMemo(() => (minute === null ? null : shopNow(new Date(minute * MINUTE))), [minute]);
}
