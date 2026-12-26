import type { Metadata } from "next";
import { Barbers } from "@/components/site/Barbers";
import { Contacts } from "@/components/site/Contacts";
import { Hero } from "@/components/site/Hero";
import { Mirror } from "@/components/site/Mirror";
import { Reviews } from "@/components/site/Reviews";
import { Services } from "@/components/site/Services";
import { reviews } from "@/data/demo";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function HomePage() {
  return (
    <>
      <Hero />
      <Services />
      <Barbers />
      <Mirror />
      <Reviews title="Говорят из кресла" items={reviews.slice(0, 5)} showBarber />
      <Contacts />
    </>
  );
}
