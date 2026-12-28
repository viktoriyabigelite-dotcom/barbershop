"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { Work } from "@/lib/catalog";
import { useDragScroll } from "./use-drag-scroll";

export function Gallery({ works }: { works: Work[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState(0);
  const { track, dragged, handlers } = useDragScroll<HTMLUListElement>();
  const swipe = useRef<number | null>(null);
  const work = works[current];

  const move = (step: number) => setCurrent((index) => (index + step + works.length) % works.length);
  const open = (index: number) => {
    if (dragged.current) return;
    setCurrent(index);
    dialog.current?.showModal();
  };

  if (works.length === 0) return null;
  return (
    <section aria-labelledby="works-title">
      <h2 id="works-title" className="gutter display mb-8 text-[clamp(3.5rem,9vw,9rem)] md:mb-12">
        Работы
      </h2>
      <ul ref={track} {...handlers} className="reviews-track flex cursor-grab snap-x snap-mandatory gap-3 overflow-x-auto px-[clamp(1.25rem,4vw,4rem)]">
        {works.map((item, index) => (
          <li key={item.url} className="w-[72vw] shrink-0 snap-center sm:w-[44vw] lg:w-[29vw]">
            <button type="button" onClick={() => open(index)} aria-label={`Открыть: ${item.alt}`} className="group block w-full cursor-zoom-in overflow-hidden">
              <Image
                src={item.url}
                alt=""
                width={900}
                height={1100}
                draggable={false}
                sizes="(min-width: 1024px) 29vw, (min-width: 640px) 44vw, 72vw"
                className="aspect-[9/11] w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </button>
            <p className="mt-3 text-steel">{item.alt}</p>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        aria-label="Просмотр работ"
        className="lightbox"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") move(1);
          if (event.key === "ArrowLeft") move(-1);
        }}
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        onPointerDown={(event) => (swipe.current = event.clientX)}
        onPointerUp={(event) => {
          const distance = swipe.current === null ? 0 : event.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(distance) > 60) move(distance < 0 ? 1 : -1);
        }}
      >
        {work && (
          <figure className="flex h-full flex-col">
            <div className="relative min-h-0 flex-1 touch-pan-y">
              <Image key={work.url} src={work.url} alt={work.alt} fill sizes="90vw" draggable={false} className="lightbox-image object-contain" />
            </div>
            <figcaption className="flex items-center justify-between gap-4 pt-4">
              <span aria-live="polite">
                {work.alt}{" "}
                <span className="text-steel tabular-nums">
                  {current + 1} из {works.length}
                </span>
              </span>
              <span className="flex shrink-0 gap-2">
                <button type="button" className="icon-button" onClick={() => move(-1)} aria-label="Предыдущая работа">
                  ←
                </button>
                <button type="button" className="icon-button" onClick={() => move(1)} aria-label="Следующая работа">
                  →
                </button>
                <button type="button" className="icon-button" onClick={() => dialog.current?.close()} aria-label="Закрыть">
                  ✕
                </button>
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </section>
  );
}
