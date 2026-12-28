"use client";

import { useState } from "react";
import { Notice } from "./Field";
import { send, useSave } from "./use-save";

type Props = { path: string; isActive: boolean; on: string; off: string; warning: string; blocked?: string };

/** Показ на сайте. Отключение спрашивает подтверждение и объясняет последствия. */
export function ActiveSwitch({ path, isActive, on, off, warning, blocked }: Props) {
  const save = useSave();
  const [asking, setAsking] = useState(false);
  const change = (next: boolean) =>
    void save.run(async () => {
      await send("PATCH", path, { isActive: next });
      setAsking(false);
    });

  return (
    <div className="mt-6 max-w-3xl bg-graphite px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-lg">{isActive ? on : off}</p>
        {isActive && !asking && (
          <button type="button" className="link cursor-pointer py-2" onClick={() => setAsking(true)}>
            Отключить
          </button>
        )}
        {!isActive && (
          <button type="button" disabled={save.saving || Boolean(blocked)} className="btn btn-small cursor-pointer disabled:cursor-not-allowed disabled:opacity-50" onClick={() => change(true)}>
            Показать на сайте
          </button>
        )}
      </div>
      {!isActive && blocked && <p className="mt-2 text-steel">{blocked}</p>}
      {isActive && asking && (
        <div className="mt-3">
          <p className="max-w-[60ch] text-steel">{warning}</p>
          <div className="mt-3 flex gap-6">
            <button type="button" disabled={save.saving} className="btn btn-small cursor-pointer" onClick={() => change(false)}>
              Да, отключить
            </button>
            <button type="button" className="link cursor-pointer py-2" onClick={() => setAsking(false)}>
              Оставить
            </button>
          </div>
        </div>
      )}
      <Notice save={save} />
    </div>
  );
}
