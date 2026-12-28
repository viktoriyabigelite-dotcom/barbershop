import type { Metadata } from "next";
import { AdminPanel } from "@/components/panel/Panel";
import { dayLabel, shopNow, toTime } from "@/lib/time";
import { recentAudit } from "@/server/auth/audit";
import { requirePage } from "@/server/auth/page";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Журнал действий" };

const JOURNAL_SIZE = 30;

export default async function AdminPage() {
  const { login } = await requirePage("ADMIN");
  const entries = await recentAudit(getDb(), JOURNAL_SIZE);
  const today = shopNow().date;
  return (
    <AdminPanel title="Журнал действий" login={login}>
      <p className="mt-3 text-steel">Последние {JOURNAL_SIZE} событий, время Ташкента.</p>
      <div className="mt-5 max-w-4xl overflow-x-auto">
        <table className="w-full min-w-96 text-left">
          <thead className="text-steel">
            <tr>
              <th className="py-2 pr-6 font-normal">Когда</th>
              <th className="py-2 pr-6 font-normal">Что</th>
              <th className="py-2 font-normal">Кто</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const { date, minutes } = shopNow(entry.createdAt);
              return (
                <tr key={entry.id} className="border-t border-graphite">
                  <td className="py-3 pr-6 whitespace-nowrap tabular-nums">
                    {dayLabel(date, today)}, {toTime(minutes)}
                  </td>
                  <td className="py-3 pr-6">
                    {entry.title}
                    {entry.subject && <span className="text-steel">: {entry.subject}</span>}
                  </td>
                  <td className="py-3">{entry.login}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminPanel>
  );
}
