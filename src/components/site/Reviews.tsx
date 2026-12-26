"use client";

import { findBarber, type Review } from "@/data/demo";
import { useDragScroll } from "./use-drag-scroll";

type Props = { title: string; items: Review[]; showBarber?: boolean; compact?: boolean };

export function Reviews({ title, items, showBarber = false, compact = false }: Props) {
  const { track, handlers } = useDragScroll<HTMLUListElement>();
  const step = (direction: 1 | -1) => {
    const list = track.current;
    const card = list?.querySelector("li");
    if (list && card) list.scrollBy({ left: direction * card.offsetWidth, behavior: "smooth" });
  };

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="bg-bone py-24 text-ink md:py-36">
      <div className="gutter mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-16">
        <h2 id="reviews-title" className={`display slice-in ${compact ? "text-[clamp(3rem,7vw,7rem)]" : "text-[clamp(4rem,12vw,12rem)]"}`}>
          {title}
        </h2>
        {items.length > 2 && (
          <div className="flex gap-2">
            <button type="button" className="icon-button" aria-label="Предыдущий отзыв" onClick={() => step(-1)}>
              ←
            </button>
            <button type="button" className="icon-button" aria-label="Следующий отзыв" onClick={() => step(1)}>
              →
            </button>
          </div>
        )}
      </div>
      <ul
        ref={track}
        {...handlers}
        tabIndex={0}
        aria-label="Отзывы клиентов"
        className="reviews-track flex cursor-grab snap-x snap-mandatory scroll-px-[clamp(1.25rem,4vw,4rem)] overflow-x-auto px-[clamp(1.25rem,4vw,4rem)]"
      >
        {items.map((review) => (
          <li key={review.author} className="w-[84vw] shrink-0 snap-start pr-8 md:w-[min(46rem,58vw)] md:pr-16">
            <blockquote className="text-[clamp(1.375rem,2.4vw,2.125rem)] leading-snug font-medium">{review.text}</blockquote>
            <p className="mt-6">
              <span aria-label={`Оценка ${review.rating} из 5`}>{"★".repeat(review.rating)}</span>
              <span className="ml-3">
                {review.author}
                {showBarber && `, мастер ${findBarber(review.barber)?.name ?? ""}`}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
