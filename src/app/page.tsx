import { Barbers } from "@/components/site/Barbers";
import { Contacts } from "@/components/site/Contacts";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { Mirror } from "@/components/site/Mirror";
import { Reviews } from "@/components/site/Reviews";
import { Services } from "@/components/site/Services";
import { SmoothScroll } from "@/components/site/SmoothScroll";

export default function HomePage() {
  return (
    <>
      <a href="#main" className="btn fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">
        К содержанию
      </a>
      <SmoothScroll />
      <Header />
      <main id="main">
        <Hero />
        <Services />
        <Barbers />
        <Mirror />
        <Reviews />
        <Contacts />
      </main>
      <Footer />
    </>
  );
}
