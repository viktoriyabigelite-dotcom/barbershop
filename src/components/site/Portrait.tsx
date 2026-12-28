import { ViewTransition, type CSSProperties } from "react";
import type { Barber } from "@/lib/catalog";

const SHIFTS = [
  [-9, 6, -4, 11, -7, 5, -12],
  [7, -10, 5, -6, 12, -8, 4],
  [-6, 9, -12, 5, -5, 10, -7],
  [10, -5, 8, -11, 6, -9, 7],
];

/** Портрет из полос. assemble: полосы сходятся сами при открытии страницы. */
export function Portrait({ barber, variant, assemble = false }: { barber: Pick<Barber, "slug" | "name" | "photoUrl">; variant: number; assemble?: boolean }) {
  return (
    <ViewTransition name={`barber-${barber.slug}`} share="portrait-move" default="none">
      <div
        className={`strips ${assemble ? "strips-assemble" : ""}`}
        role="img"
        aria-label={`Портрет: ${barber.name}`}
        style={{ "--photo": `url(${barber.photoUrl})` } as CSSProperties}
      >
        {SHIFTS[variant % SHIFTS.length]?.map((shift, strip) => (
          <i key={strip} style={{ "--i": strip, "--shift": `${shift}%` } as CSSProperties} />
        ))}
      </div>
    </ViewTransition>
  );
}
