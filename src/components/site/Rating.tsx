import { formatRating, type Barber } from "@/lib/catalog";

/** Средняя оценка мастера. Пока отзывов нет, ничего не показываем. */
export function Rating({ of: { rating }, className = "" }: { of: Barber; className?: string }) {
  const value = formatRating(rating);
  return (
    value && (
      <span className={`text-steel tabular-nums ${className}`} aria-label={`Рейтинг ${value} из 5`}>
        {value} ★
      </span>
    )
  );
}
