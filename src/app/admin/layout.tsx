import type { Metadata } from "next";

/** Права проверяет каждая страница сама: layout при переходах не выполняется заново. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
