import type { MetadataRoute } from "next";
import { absolute } from "@/lib/seo";
import { siteBarbers } from "@/server/site-catalog";

const PAGES = ["/", "/services", "/barbers", "/booking", "/about", "/contacts"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const barbers = await siteBarbers();
  return [...PAGES, ...barbers.map(({ slug }) => `/barbers/${slug}`)].map((path) => ({ url: absolute(path) }));
}
