import type { Metadata, Viewport } from "next";
import { Golos_Text, Sofia_Sans_Extra_Condensed } from "next/font/google";
import { site } from "@/config/site";
import "./globals.css";

const golos = Golos_Text({ subsets: ["latin", "cyrillic"], variable: "--font-golos", display: "swap" });
const sofia = Sofia_Sans_Extra_Condensed({ subsets: ["latin", "cyrillic"], variable: "--font-sofia", display: "swap" });

export const metadata: Metadata = {
  title: { default: `${site.name}. ${site.tagline}`, template: `%s | ${site.name}` },
  description: "Стрижка, фейд, борода и бритьё опасной бритвой. Выберите мастера и время, запись занимает минуту.",
  openGraph: { locale: "ru_RU", type: "website", siteName: site.name },
};

export const viewport: Viewport = { themeColor: "#0b0d10", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${golos.variable} ${sofia.variable}`}>
      <body>{children}</body>
    </html>
  );
}
