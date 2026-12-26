/** Даты хранятся строкой ГГГГ-ММ-ДД, время: минутами от полуночи. Всё в часовом поясе барбершопа. */
export const TIME_ZONE = "Asia/Tashkent";

const clock = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export type Moment = { date: string; minutes: number };

export function shopNow(at: Date = new Date()): Moment {
  const part = Object.fromEntries(clock.formatToParts(at).map(({ type, value }) => [type, value]));
  return { date: `${part.year}-${part.month}-${part.day}`, minutes: Number(part.hour) * 60 + Number(part.minute) };
}

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

export function addDays(date: string, days: number) {
  const value = utc(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export const weekday = (date: string) => utc(date).getUTCDay();

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", ...options }).format(utc(date));

export const dayNumber = (date: string) => format(date, { day: "numeric" });
export const weekdayShort = (date: string) => format(date, { weekday: "short" });
export const monthShort = (date: string) => format(date, { month: "short" }).replace(".", "");
export const dayLong = (date: string) => format(date, { weekday: "long", day: "numeric", month: "long" });

const ON_WEEKDAY = ["в воскресенье", "в понедельник", "во вторник", "в среду", "в четверг", "в пятницу", "в субботу"];

/** «в среду, 30 декабря» для предложений вроде «ждём вас …». */
export const onDay = (date: string) => `${ON_WEEKDAY[weekday(date)]}, ${format(date, { day: "numeric", month: "long" })}`;

/** «Сегодня», «Завтра» или «29 декабря». */
export function dayLabel(date: string, today: string) {
  if (date === today) return "Сегодня";
  if (date === addDays(today, 1)) return "Завтра";
  return format(date, { day: "numeric", month: "long" });
}

export const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function toMinutes(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** Момент по часам барбершопа. В Узбекистане нет перехода на летнее время, сдвиг всегда +05:00. */
export const shopInstant = (date: string, minutes: number) => new Date(`${date}T${toTime(minutes)}:00+05:00`);
