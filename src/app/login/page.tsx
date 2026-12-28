import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { site } from "@/config/site";
import { HOME } from "@/lib/roles";
import { currentSession } from "@/server/auth/page";

export const metadata: Metadata = { title: "Вход", robots: { index: false, follow: false } };

export default async function LoginPage() {
  const session = await currentSession();
  if (session) redirect(HOME[session.role]);
  return (
    <main id="main" className="gutter flex min-h-svh flex-col justify-center py-16">
      <div className="mx-auto w-full max-w-md">
        <Link href="/" className="text-xl font-black tracking-tight" aria-label={`${site.name}, на главную`}>
          {site.name}
        </Link>
        <h1 className="display mt-6 text-[clamp(3.5rem,9vw,6rem)]">Вход</h1>
        <p className="mt-3 text-steel">Для администратора и мастеров. Чтобы записаться на стрижку, входить не нужно.</p>
        <LoginForm />
      </div>
    </main>
  );
}
