import { site } from "@/config/site";

/** Пока бот не создан (Шаг 9), вместо ссылки показывается честное пояснение. */
export function TelegramLink({ start, children }: { start?: string; children: React.ReactNode }) {
  if (!site.telegramBot) {
    return (
      <div>
        <button type="button" disabled className="btn cursor-not-allowed opacity-50">
          {children}
        </button>
        <p className="mt-2 text-sm opacity-75">Бот ещё не подключён.</p>
      </div>
    );
  }
  return (
    <a href={`https://t.me/${site.telegramBot}${start ? `?start=${start}` : ""}`} className="btn" target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
