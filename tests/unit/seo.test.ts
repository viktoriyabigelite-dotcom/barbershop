import { afterEach, expect, it, vi } from "vitest";

/** Адрес читается один раз при загрузке модуля, поэтому для каждого случая модуль загружается заново. */
async function load(env: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv("SITE_URL", "");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return import("@/lib/seo");
}
afterEach(() => vi.unstubAllEnvs());

it("адрес сайта: своя настройка важнее адреса Vercel", async () => {
  expect((await load({})).absolute("/booking")).toBe("http://localhost:3400/booking");
  expect((await load({ VERCEL_PROJECT_PRODUCTION_URL: "zulf.vercel.app" })).absolute("/")).toBe("https://zulf.vercel.app/");
  expect((await load({ VERCEL_PROJECT_PRODUCTION_URL: "zulf.vercel.app", SITE_URL: "https://zulf.example" })).absolute("/")).toBe("https://zulf.example/");
});

it("карточка барбершопа: часы работы и безопасная строка", async () => {
  const text = (await load({})).shopJsonLd();
  const hours = JSON.parse(text).openingHoursSpecification;
  expect(hours).toHaveLength(7);
  expect(hours[0]).toMatchObject({ dayOfWeek: "Sunday", opens: "10:00", closes: "20:00" });
  expect(hours[1]).toMatchObject({ dayOfWeek: "Monday", opens: "10:00", closes: "21:00" });
  expect(text).not.toContain("<");
});

it("описание страницы: постоянный адрес и картинка мастера", async () => {
  const { pageMetadata } = await load({});
  const page = pageMetadata({ path: "/barbers/timur", title: "Тимур", description: "Описание", image: { url: "/art/barber-timur.webp", alt: "Тимур" } });
  expect(page).toMatchObject({ title: "Тимур", alternates: { canonical: "/barbers/timur" }, openGraph: { url: "/barbers/timur", images: [{ url: "/art/barber-timur.webp" }] } });
});
