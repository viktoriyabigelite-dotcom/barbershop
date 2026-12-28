import { Suspense } from "react";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { pageMetadata } from "@/lib/seo";
import { siteBarbers, siteServices } from "@/server/site-catalog";

export const metadata = pageMetadata({ path: "/booking", title: "Онлайн-запись", description: "Выберите услугу, мастера и время. Запись занимает минуту." });

async function Flow() {
  const [services, barbers] = await Promise.all([siteServices(), siteBarbers()]);
  return <BookingFlow services={services} barbers={barbers} />;
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="gutter min-h-svh pt-36">
          <h1 className="display text-[clamp(3rem,8vw,7rem)]">Онлайн-запись</h1>
        </div>
      }
    >
      <Flow />
    </Suspense>
  );
}
