import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdminPanel } from "@/components/panel/Panel";
import { listAdminBarbers } from "@/server/admin/barbers";
import { requirePage } from "@/server/auth/page";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Мастера" };

export default async function AdminBarbersPage() {
  const { login } = await requirePage("ADMIN");
  const barbers = await listAdminBarbers(getDb());
  return (
    <AdminPanel title="Мастера" login={login}>
      <Link href="/admin/barbers/new" className="btn mt-6">
        Добавить мастера
      </Link>
      <ul className="mt-8 max-w-4xl">
        {barbers.map(({ id, name, grade, photoUrl, isActive, _count }) => (
          <li key={id} className="border-t border-graphite">
            <Link href={`/admin/barbers/${id}`} prefetch={false} className="flex items-center gap-5 py-3 hover:bg-graphite">
              <span className="relative h-24 w-18 shrink-0 bg-graphite">{photoUrl && <Image src={photoUrl} alt="" fill sizes="5rem" className="object-cover" />}</span>
              <span className="flex-1">
                <span className="block text-lg font-semibold">{name}</span>
                <span className="block text-steel">
                  {grade}. Услуг: {_count.services}, работ: {_count.portfolio}
                </span>
              </span>
              <span className={isActive ? "pr-3" : "pr-3 text-steel"}>{isActive ? "На сайте" : "Скрыт"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AdminPanel>
  );
}
