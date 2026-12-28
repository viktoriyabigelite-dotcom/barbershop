import type { Metadata } from "next";
import { closingMinutes, OPENING_MINUTES, site } from "@/config/site";
import { toTime } from "./time";

/** Адрес сайта для ссылок в поиске и мессенджерах. На Vercel без SITE_URL берётся адрес проекта. */
function readSiteUrl() {
  const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: vercel } = process.env;
  return new URL(SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3400"));
}
export const siteUrl = readSiteUrl();
export const absolute = (path: string) => new URL(path, siteUrl).href;

const COVER = { url: "/art/cover.jpg", width: 1200, height: 630, alt: `${site.name}: красное кресло и зеркало с лампами` };

type Page = { path: string; title?: string; description: string; image?: { url: string; alt: string } };

/** Описание страницы. path становится постоянным адресом: варианты с ?barber= и ?service= в поиске не двоятся. */
export function pageMetadata({ path, title, description, image = COVER }: Page): Metadata {
  return {
    ...(title && { title }),
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "ru_RU", siteName: site.name, url: path, title: title ?? `${site.name}. ${site.tagline}`, description, images: [image] },
    twitter: { card: "summary_large_image" },
  };
}

const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Карточка барбершопа для поисковиков (schema.org). Знак «<» экранирован: строка попадает внутрь <script>. */
export function shopJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "HairSalon",
    name: site.name,
    description: site.tagline,
    url: absolute("/"),
    image: absolute(COVER.url),
    telephone: site.phone,
    address: { "@type": "PostalAddress", streetAddress: site.address, addressLocality: site.city, addressCountry: "UZ" },
    geo: { "@type": "GeoCoordinates", latitude: site.map.lat, longitude: site.map.lon },
    openingHoursSpecification: WEEK.map((dayOfWeek, day) => ({ "@type": "OpeningHoursSpecification", dayOfWeek, opens: toTime(OPENING_MINUTES), closes: toTime(closingMinutes(day)) })),
    potentialAction: { "@type": "ReserveAction", target: absolute("/booking") },
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
