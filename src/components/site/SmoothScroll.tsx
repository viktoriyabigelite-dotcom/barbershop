"use client";

import { useEffect } from "react";
import { prefersReducedMotion } from "@/lib/gl";

/** Плавная прокрутка колесом. На телефоне и при reduced motion остаётся обычная. */
export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion() || !window.matchMedia("(pointer: fine)").matches) return;
    let cancelled = false;
    let destroy = () => {};
    void import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.12 });
      destroy = () => lenis.destroy();
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, []);
  return null;
}
