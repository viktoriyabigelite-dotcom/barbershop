import type { Metadata } from "next";
import { Panel } from "@/components/panel/Panel";
import { requirePage } from "@/server/auth/page";

export const metadata: Metadata = { title: "Кабинет мастера", robots: { index: false, follow: false } };

export default async function BarberCabinetPage() {
  const session = await requirePage("BARBER");
  return (
    <Panel title="Кабинет мастера" user={`${session.barberName}, мастер`}>
      <p className="mt-6 max-w-[52ch] text-lg text-steel">Вход работает. Записи, график и клиенты появятся здесь позже.</p>
    </Panel>
  );
}
