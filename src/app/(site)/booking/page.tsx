import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingFlow } from "@/components/booking/BookingFlow";

export const metadata: Metadata = { title: "Онлайн-запись", description: "Выберите услугу, мастера и время. Запись занимает минуту." };

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="gutter min-h-svh pt-36">
          <h1 className="display text-[clamp(3rem,8vw,7rem)]">Онлайн-запись</h1>
        </div>
      }
    >
      <BookingFlow />
    </Suspense>
  );
}
