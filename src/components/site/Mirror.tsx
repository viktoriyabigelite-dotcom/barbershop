"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { prefersReducedMotion } from "@/lib/gl";
import type { FogMirror } from "@/lib/fog";

/** Запотевшее зеркало. Без WebGL и при reduced motion видно чистый зал. */
export function Mirror() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = section.current;
    const surface = canvas.current;
    if (!host || !surface || prefersReducedMotion()) return;
    const abort = new AbortController();
    const { signal } = abort;
    let mirror: FogMirror | null = null;
    let requested = false;

    const boot = async () => {
      const { FogMirror: Fog } = await import("@/lib/fog");
      if (signal.aborted) return;
      try {
        const created = await Fog.create(surface, "/art/salon.webp", "/art/salon-blur.webp");
        if (signal.aborted) return created.destroy();
        mirror = created;
      } catch {
        return;
      }
      surface.style.opacity = "1";
      progress();
      mirror.start();
    };
    const progress = () => {
      const box = host.getBoundingClientRect();
      const passed = -box.top / (box.height - window.innerHeight);
      mirror?.clear(Math.max(0, Math.min(1, (passed - 0.35) / 0.55)));
    };
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return mirror?.stop();
        if (mirror) return mirror.start();
        if (!requested) {
          requested = true;
          void boot();
        }
      },
      { rootMargin: "300px" },
    );
    watch.observe(host);

    let last: [number, number] | null = null;
    const wipe = (event: PointerEvent) => {
      const box = surface.getBoundingClientRect();
      const point: [number, number] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
      mirror?.wipe(last ?? point, point);
      last = point;
    };
    host.addEventListener("pointermove", wipe, { signal });
    for (const type of ["pointerleave", "pointercancel", "pointerdown"] as const) {
      host.addEventListener(type, () => (last = null), { signal });
    }
    window.addEventListener("scroll", progress, { passive: true, signal });
    return () => {
      abort.abort();
      watch.disconnect();
      mirror?.destroy();
    };
  }, []);

  return (
    <section ref={section} aria-labelledby="mirror-title" className="relative h-[210svh] touch-pan-y">
      <div className="sticky top-0 h-svh overflow-hidden">
        <Image src="/art/salon.webp" alt="Зал барбершопа: красное кресло, зеркало с лампами, полка с флаконами" fill sizes="100vw" className="object-cover" />
        <canvas ref={canvas} className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700" aria-hidden="true" />
        <div className="gutter pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-ink via-ink/70 to-transparent pt-40 pb-10 md:pb-14">
          <h2 id="mirror-title" className="display text-[clamp(4rem,12vw,12rem)]">
            Протрите зеркало
          </h2>
          <p className="mt-4 max-w-[46ch] md:text-lg">За ним тёплый свет, тяжёлое кресло и музыка, под которую можно молчать.</p>
        </div>
      </div>
    </section>
  );
}
