"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "@/lib/gl";
import type { HairField } from "@/lib/hair";

/** Заменяет обычный текст названия живыми волосками. Без WebGL остаётся текст. */
export function HairName({ children }: { children: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const blade = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = section.current;
    const surface = canvas.current;
    if (!host || !surface) return;
    const still = prefersReducedMotion();
    const abort = new AbortController();
    const { signal } = abort;
    let field: HairField | null = null;
    let visible = true;
    let width = 0;

    const sync = () => {
      if (visible && !document.hidden) field?.start();
      else field?.stop();
    };
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      sync();
    });
    const resize = new ResizeObserver(() => {
      if (!field || Math.abs(surface.clientWidth - width) < 2) return;
      width = surface.clientWidth;
      field.resize();
    });

    const boot = async () => {
      const [{ HairField: Field }] = await Promise.all([import("@/lib/hair"), document.fonts.ready]);
      if (signal.aborted) return;
      try {
        field = new Field(surface, { rows: [...host.querySelectorAll<HTMLElement>("[data-hair-row]")], still });
      } catch {
        return;
      }
      width = surface.clientWidth;
      field.resize();
      host.dataset.hair = "on";
      watch.observe(host);
      resize.observe(surface);
      sync();
    };
    void boot();

    let last: { x: number; y: number } | null = null;
    const move = (event: PointerEvent) => {
      if (!field || still) return;
      const box = surface.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      const from = last ?? { x, y };
      last = { x, y };
      if (Math.hypot(x - from.x, y - from.y) < 0.5) return;
      field.cancelDemo();
      field.cut(from.x, from.y, x, y, event.pointerType === "mouse" ? 17 : 22);
      const edge = blade.current;
      if (edge && event.pointerType === "mouse") {
        const tilt = Math.max(-28, Math.min(28, (x - from.x) * 1.4));
        edge.style.opacity = "1";
        edge.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${tilt}deg)`;
      }
    };
    const leave = () => {
      last = null;
      if (blade.current) blade.current.style.opacity = "0";
    };
    host.addEventListener("pointermove", move, { signal });
    host.addEventListener("pointerdown", (event) => event.pointerType !== "mouse" && (last = null), { signal });
    for (const type of ["pointerleave", "pointercancel", "pointerup"] as const) {
      host.addEventListener(type, (event) => (type !== "pointerup" || event.pointerType !== "mouse") && leave(), { signal });
    }
    document.addEventListener("visibilitychange", sync, { signal });
    surface.addEventListener(
      "webglcontextlost",
      () => {
        field?.stop();
        field = null;
        delete host.dataset.hair;
      },
      { signal },
    );

    return () => {
      abort.abort();
      watch.disconnect();
      resize.disconnect();
      field?.destroy();
    };
  }, []);

  return (
    <section ref={section} className="hero relative flex h-svh min-h-[36rem] touch-pan-y flex-col overflow-hidden pt-16">
      <canvas ref={canvas} className="hero-canvas" aria-hidden="true" />
      {children}
      <div ref={blade} className="blade" aria-hidden="true" />
    </section>
  );
}
