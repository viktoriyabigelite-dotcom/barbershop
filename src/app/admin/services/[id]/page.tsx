import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActiveSwitch } from "@/components/admin/ActiveSwitch";
import { PhotoEditor } from "@/components/admin/PhotoEditor";
import { ServiceForm } from "@/components/admin/ServiceForm";
import { AdminPanel, PanelTitle } from "@/components/panel/Panel";
import { getAdminService, listCategories } from "@/server/admin/services";
import { requirePage } from "@/server/auth/page";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Услуга" };

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { login } = await requirePage("ADMIN");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [service, categories] = await Promise.all([getAdminService(getDb(), id), listCategories(getDb())]);
  if (!service) notFound();
  return (
    <AdminPanel title={service.name} login={login}>
      <ActiveSwitch
        path={`services/${id}`}
        isActive={service.isActive}
        on="Услуга включена"
        off="Услуга отключена, записаться на неё нельзя"
        warning="Услуга пропадёт с сайта, новых записей на неё не будет. Уже созданные записи сохранятся."
      />

      <PanelTitle>Описание и цена</PanelTitle>
      <p className="mt-1 max-w-[60ch] text-steel">Новая цена действует для новых записей. В созданных раньше остаётся прежняя.</p>
      <ServiceForm service={service} categories={categories} />

      <PanelTitle>Фото</PanelTitle>
      <PhotoEditor path={`services/${id}/photo`} url={service.imageUrl} alt={service.imageAlt ?? service.name} hint="Услуги с фото попадают в большой блок на главной. Без фото услуга видна только в списке цен." removable />
    </AdminPanel>
  );
}
