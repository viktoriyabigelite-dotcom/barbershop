"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";

/** Карта загружается, только когда до неё почти долистали. */
export function LazyMap() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const { lat, lon } = site.map;

  useEffect(() => {
    if (!box.current) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        watch.disconnect();
      },
      { rootMargin: "400px" },
    );
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const bbox = [lon - 0.012, lat - 0.006, lon + 0.012, lat + 0.006].join("%2C");
  return (
    <div ref={box} className="h-[26rem] bg-graphite md:h-[34rem]">
      {near && (
        <iframe
          title={`Карта: ${site.city}, ${site.address}`}
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`}
          className="map-frame h-full w-full border-0"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
    </div>
  );
}
