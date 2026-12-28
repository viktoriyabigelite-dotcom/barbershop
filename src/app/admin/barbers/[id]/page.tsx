import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AccessForm } from "@/components/admin/AccessForm";
import { ActiveSwitch } from "@/components/admin/ActiveSwitch";
import { BarberForm } from "@/components/admin/BarberForm";
import { GalleryEditor } from "@/components/admin/GalleryEditor";
import { PhotoEditor } from "@/components/admin/PhotoEditor";
import { AdminPanel, PanelTitle } from "@/components/panel/Panel";
import { getAdminBarber } from "@/server/admin/barbers";
import { listAdminServices } from "@/server/admin/services";
import { requirePage } from "@/server/auth/page";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Мастер" };

export default async function EditBarberPage({ params }: { params: Promise<{ id: string }> }) {
  const { login } = await requirePage("ADMIN");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [barber, services] = await Promise.all([getAdminBarber(getDb(), id), listAdminServices(getDb())]);
  if (!barber) notFound();

  const kept = barber.upcoming > 0 ? `Предстоящих записей: ${barber.upcoming}. Они сохранятся, предупредите клиентов сами.` : "Предстоящих записей нет.";
  return (
    <AdminPanel title={barber.name} login={login}>
      {barber.isActive && (
        <Link href={`/barbers/${barber.slug}`} className="link mt-3 inline-block py-2">
          Открыть страницу на сайте
        </Link>
      )}
      <ActiveSwitch
        path={`barbers/${id}`}
        isActive={barber.isActive}
        on="Мастер показан на сайте, к нему можно записаться"
        off="Мастер скрыт, записаться к нему нельзя"
        warning={`Мастер пропадёт с сайта, новых записей не будет, вход в кабинет закроется. ${kept}`}
        blocked={barber.missing.length > 0 ? `Чтобы показать мастера, нужны: ${barber.missing.join(", ")}.` : undefined}
      />

      <PanelTitle>Портрет</PanelTitle>
      <PhotoEditor path={`barbers/${id}/photo`} url={barber.photoUrl || null} alt={`Портрет: ${barber.name}`} hint="JPEG, PNG или WebP. Лучше вертикальное фото по пояс: сайт обрежет его до пропорций 3 на 4." />

      <PanelTitle>Анкета</PanelTitle>
      <BarberForm barber={barber} services={services} />

      <PanelTitle>Работы</PanelTitle>
      <GalleryEditor barberId={id} initial={barber.works} />

      <PanelTitle>Вход в кабинет мастера</PanelTitle>
      <p className="mt-1 max-w-[60ch] text-steel">{barber.login ? "Доступ открыт. Новый пароль завершит прежние входы мастера." : "Доступа пока нет. Придумайте логин и пароль."}</p>
      <AccessForm barberId={id} login={barber.login} />
    </AdminPanel>
  );
}
