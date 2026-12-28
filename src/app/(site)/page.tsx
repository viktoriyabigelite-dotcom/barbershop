import { Barbers } from "@/components/site/Barbers";
import { Contacts } from "@/components/site/Contacts";
import { Hero } from "@/components/site/Hero";
import { Mirror } from "@/components/site/Mirror";
import { Reviews } from "@/components/site/Reviews";
import { Services } from "@/components/site/Services";
import { pageMetadata, shopJsonLd } from "@/lib/seo";
import { siteBarbers, siteReviews, siteServices } from "@/server/site-catalog";

export const metadata = pageMetadata({ path: "/", description: "Стрижка, фейд, борода и бритьё опасной бритвой. Выберите мастера и время, запись занимает минуту." });

export default async function HomePage() {
  const [services, barbers, reviews] = await Promise.all([siteServices(), siteBarbers(), siteReviews()]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: shopJsonLd() }} />
      <Hero />
      <Services services={services.filter((service) => service.imageUrl)} />
      <Barbers barbers={barbers} />
      <Mirror />
      <Reviews title="Говорят из кресла" items={reviews} />
      <Contacts />
    </>
  );
}
