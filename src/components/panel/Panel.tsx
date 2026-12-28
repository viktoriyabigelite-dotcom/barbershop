import Link from "next/link";
import { AdminNav } from "@/components/admin/AdminNav";
import { LogoutButtons } from "@/components/auth/LogoutButtons";
import { site } from "@/config/site";

type Props = { title: string; user: string; admin?: boolean; children: React.ReactNode };

/** Общий каркас админки и кабинета мастера: спокойный, без анимаций сайта. */
export function Panel({ title, user, admin = false, children }: Props) {
  return (
    <>
      <header className="gutter flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b border-graphite py-3">
        <p className="flex items-baseline gap-4">
          <Link href="/" className="text-xl font-black tracking-tight" aria-label={`${site.name}, открыть сайт`}>
            {site.name}
          </Link>
          <span className="text-steel">{user}</span>
        </p>
        <LogoutButtons />
      </header>
      {admin && <AdminNav />}
      <main id="main" className="gutter pt-10 pb-24">
        <h1 className="display text-[clamp(3rem,6vw,5rem)]">{title}</h1>
        {children}
      </main>
    </>
  );
}

export const AdminPanel = ({ login, ...props }: { login: string; title: string; children: React.ReactNode }) => <Panel {...props} user={`${login}, администратор`} admin />;

export const PanelTitle = ({ children }: { children: React.ReactNode }) => <h2 className="mt-14 text-xl font-semibold">{children}</h2>;
