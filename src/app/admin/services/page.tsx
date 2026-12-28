import type { Metadata } from "next";
import Link from "next/link";
import { AdminPanel, PanelTitle } from "@/components/panel/Panel";
import { formatPrice } from "@/lib/catalog";
import { listAdminServices } from "@/server/admin/services";
import { requirePage } from "@/server/auth/page";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Услуги" };

export default async function AdminServicesPage() {
  const { login } = await requirePage("ADMIN");
  const services = await listAdminServices(getDb());
  const categories = [...new Set(services.map(({ category }) => category))];
  return (
    <AdminPanel title="Услуги" login={login}>
      <Link href="/admin/services/new" className="btn mt-6">
        Добавить услугу
      </Link>
      {categories.map((category) => (
        <section key={category} className="max-w-4xl">
          <PanelTitle>{category}</PanelTitle>
          <ul className="mt-3">
            {services
              .filter((service) => service.category === category)
              .map(({ id, name, price, durationMin, isActive, barbers }) => (
                <li key={id} className="border-t border-graphite">
                  <Link href={`/admin/services/${id}`} prefetch={false} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4 hover:bg-graphite">
                    <span className="text-lg font-semibold">{name}</span>
                    <span className="text-steel tabular-nums">
                      {formatPrice(price)}, {durationMin} минут. {!isActive ? "Отключена" : barbers === 0 ? "Нет мастера, на сайте не видна" : `Мастеров: ${barbers}`}
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </AdminPanel>
  );
}
