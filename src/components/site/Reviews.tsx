"use client";

import { useRef } from "react";
import { reviews } from "@/data/demo";

export function Reviews() {
  const track = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);

  const step = (direction: 1 | -1) => {
    const list = track.current;
    const card = list?.querySelector("li");
    if (list && card) list.scrollBy({ left: direction * card.offsetWidth, behavior: "smooth" });
  };
  const finish = () => {
    drag.current = null;
    if (track.current) track.current.dataset.dragging = "false";
  };

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="bg-bone py-24 text-ink md:py-36">
      <div className="gutter mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-16">
        <h2 id="reviews-title" className="display slice-in text-[clamp(4rem,12vw,12rem)]">
          Говорят из кресла
        </h2>
        <div className="flex gap-2">
          {([[-1, "Предыдущий отзыв", "←"], [1, "Следующий отзыв", "→"]] as const).map(([direction, label, arrow]) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              onClick={() => step(direction)}
              className="size-14 cursor-pointer border border-ink text-xl transition-colors hover:bg-ink hover:text-bone"
            >
              {arrow}
            </button>
          ))}
        </div>
      </div>
      <ul
        ref={track}
        tabIndex={0}
        aria-label="Отзывы клиентов"
        className="reviews-track flex cursor-grab snap-x snap-mandatory scroll-px-[clamp(1.25rem,4vw,4rem)] overflow-x-auto px-[clamp(1.25rem,4vw,4rem)]"
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || !track.current) return;
          drag.current = { x: event.clientX, left: track.current.scrollLeft };
          track.current.setPointerCapture(event.pointerId);
          track.current.dataset.dragging = "true";
        }}
        onPointerMove={(event) => {
          if (drag.current && track.current) track.current.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        {reviews.map((review) => (
          <li key={review.author} className="w-[84vw] shrink-0 snap-start pr-8 md:w-[min(46rem,58vw)] md:pr-16">
            <blockquote className="text-[clamp(1.375rem,2.4vw,2.125rem)] leading-snug font-medium">{review.text}</blockquote>
            <p className="mt-6">
              <span aria-label={`Оценка ${review.rating} из 5`}>{"★".repeat(review.rating)}</span>
              <span className="ml-3">
                {review.author}, мастер {review.barber}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
