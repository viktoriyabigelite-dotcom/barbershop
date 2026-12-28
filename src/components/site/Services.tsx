"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatPrice, type Service } from "@/lib/catalog";

/** Панель закреплена, прокрутка переключает услуги. */
export function Services({ services }: { services: Service[] }) {
  const track = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const count = services.length;

  useEffect(() => {
    const onScroll = () => {
      const box = track.current?.getBoundingClientRect();
      if (!box) return;
      const progress = -box.top / (box.height - window.innerHeight);
      setActive(Math.max(0, Math.min(count - 1, Math.floor(progress * count))));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [count]);

  const show = (index: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box) return;
    const step = (box.height - window.innerHeight) / count;
    window.scrollTo({ top: window.scrollY + box.top + step * (index + 0.5) });
  };

  if (count === 0) return null;
  return (
    <section ref={track} id="services" aria-labelledby="services-title" style={{ height: `${count * 62 + 100}svh` }}>
      <div className="sticky top-0 grid h-svh grid-rows-[36svh_1fr] overflow-hidden md:grid-cols-2 md:grid-rows-1">
        <div className="relative md:order-2">
          {services.map((service, index) => (
            <div
              key={service.slug}
              className="service-image absolute inset-0"
              data-state={index === active ? "active" : index < active ? "past" : "next"}
              aria-hidden={index !== active}
            >
              <Image src={service.imageUrl ?? ""} alt={service.imageAlt ?? ""} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            </div>
          ))}
        </div>
        <div className="gutter flex flex-col justify-center pt-4 pb-6 md:pt-20">
          <h2 id="services-title" className="mb-3 text-steel md:mb-6 md:text-lg">
            Услуги и цены
          </h2>
          <ul>
            {services.map((service, index) => (
              <li key={service.slug} data-active={index === active}>
                <button
                  type="button"
                  onClick={() => show(index)}
                  aria-expanded={index === active}
                  className={`flex w-full cursor-pointer items-baseline justify-between gap-4 py-1.5 text-left transition-colors ${index === active ? "text-bone" : "text-steel/75 hover:text-steel"}`}
                >
                  <span className="display text-[clamp(2rem,min(5.2vw,8svh),5.25rem)]">{service.name}</span>
                  <span className="shrink-0 text-sm tabular-nums md:text-base">{`от ${formatPrice(service.minPrice)}`}</span>
                </button>
                <div className="service-details">
                  <div>
                    <p className="max-w-[46ch] pt-1 text-steel">{service.description}</p>
                    <div className="flex items-center gap-5 pt-3 pb-4">
                      <Link href={`/booking?service=${service.slug}`} className="btn btn-small">
                        Записаться
                      </Link>
                      <span className="text-steel">{service.durationMin} минут</span>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/services" className="link mt-3 self-start py-2">
            Все услуги
          </Link>
        </div>
      </div>
    </section>
  );
}
