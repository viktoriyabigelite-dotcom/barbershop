import type { Metadata } from "next";
import { ServiceForm } from "@/components/admin/ServiceForm";
import { AdminPanel } from "@/components/panel/Panel";
import { listCategories } from "@/server/admin/services";
import { requirePage } from "@/server/auth/page";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Новая услуга" };

export default async function NewServicePage() {
  const { login } = await requirePage("ADMIN");
  return (
    <AdminPanel title="Новая услуга" login={login}>
      <p className="mt-3 max-w-[60ch] text-steel">Услуга появится на сайте, когда вы отметите её в анкете хотя бы одного мастера.</p>
      <ServiceForm categories={await listCategories(getDb())} />
    </AdminPanel>
  );
}
