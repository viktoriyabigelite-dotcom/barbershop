import { expect, it } from "vitest";
import { formatPrice, formatRating, formatYears } from "@/lib/catalog";

it("стаж со склонением", () => {
  expect([0, 1, 4, 9, 11, 21, 22].map(formatYears)).toEqual(["меньше года", "1 год", "4 года", "9 лет", "11 лет", "21 год", "22 года"]);
});

it("цена из тийинов, рейтинг с одним знаком", () => {
  expect(formatPrice(15_000_000).replace(/\s/g, " ")).toBe("150 000 сум");
  expect(formatRating({ average: 5, count: 3 })).toBe("5,0");
  expect(formatRating(null)).toBeNull();
});
