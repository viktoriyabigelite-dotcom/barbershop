import type { Metadata } from "next";
import { BarberForm } from "@/components/admin/BarberForm";
import { AdminPanel } from "@/components/panel/Panel";
import { listAdminServices } from "@/server/admin/services";
import { requirePage } from "@/server/auth/page";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Новый мастер" };

export default async function NewBarberPage() {
  const { login } = await requirePage("ADMIN");
  return (
    <AdminPanel title="Новый мастер" login={login}>
      <p className="mt-3 max-w-[60ch] text-steel">Сначала мастер скрыт. После сохранения загрузите портрет и включите показ на сайте. График по умолчанию: часы работы барбершопа, обед с 14 до 15.</p>
      <BarberForm services={await listAdminServices(getDb())} />
    </AdminPanel>
  );
}
