"use client";

import { useState } from "react";
import { signOut } from "@/lib/api";

export function LogoutButtons() {
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const leave = async (everywhere: boolean) => {
    setState("sending");
    try {
      await signOut(everywhere);
      window.location.replace("/login");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {state === "failed" && <p role="alert">Не удалось выйти, попробуйте ещё раз.</p>}
      <button type="button" disabled={state === "sending"} className="link cursor-pointer py-2" onClick={() => void leave(false)}>
        Выйти
      </button>
      <button type="button" disabled={state === "sending"} className="link cursor-pointer py-2 text-steel" onClick={() => void leave(true)}>
        Выйти на всех устройствах
      </button>
    </div>
  );
}
