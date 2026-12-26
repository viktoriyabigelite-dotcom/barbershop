"use client";

import { useRef, type PointerEvent } from "react";

/** Перетаскивание ленты мышью. dragged отличает перетаскивание от клика. */
export function useDragScroll<T extends HTMLElement>() {
  const track = useRef<T>(null);
  const start = useRef<{ x: number; left: number } | null>(null);
  const dragged = useRef(false);

  const finish = () => {
    start.current = null;
    if (track.current) track.current.dataset.dragging = "false";
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<T>) => {
      dragged.current = false;
      if (event.pointerType === "mouse" && track.current) start.current = { x: event.clientX, left: track.current.scrollLeft };
    },
    onPointerMove: (event: PointerEvent<T>) => {
      const list = track.current;
      if (!start.current || !list) return;
      const distance = event.clientX - start.current.x;
      if (!dragged.current && Math.abs(distance) < 6) return;
      if (!dragged.current) list.setPointerCapture(event.pointerId);
      dragged.current = true;
      list.dataset.dragging = "true";
      list.scrollLeft = start.current.left - distance;
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onPointerLeave: finish,
  };
  return { track, dragged, handlers };
}
