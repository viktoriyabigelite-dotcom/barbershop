import type { DaySlots, getAlternatives, NearestDays } from "@/server/booking/availability";
import type { BookingErrorCode } from "@/server/booking/errors";
import { CLIENT_HORIZON_DAYS } from "@/server/booking/slots";
import { addDays, shopNow } from "./time";

/** Запросы сайта к своему API. */
export type Alternatives = Awaited<ReturnType<typeof getAlternatives>>;
export type BookingPayload = { barber: string; service: string; date: string; time: string; name: string; phone: string; paymentMode: "ONLINE" | "ON_SITE" };
export type SavedBooking = { status: string; startsAt: string; endsAt: string; holdExpiresAt: string | null; price: number; token: string };

const READ_TIMEOUT_MS = 20_000;
/** Больше, чем сервер ждёт очереди к мастеру: иначе форма сдалась бы раньше ответа. */
export const WRITE_TIMEOUT_MS = 45_000;
const NEAREST_TTL_MS = 60_000;

/** Отказ сервера с понятным клиенту текстом. Обрыв связи остаётся обычной ошибкой fetch. */
export class ApiError extends Error {
  constructor(
    readonly code: BookingErrorCode | "INTERNAL",
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { signal: AbortSignal.timeout(READ_TIMEOUT_MS), ...init });
  const body = await response.json();
  if (!response.ok) throw new ApiError(body.error.code, body.error.message, body.error.details);
  return body;
}

/** Все дни, на которые можно записаться, начиная с сегодняшнего. */
export async function fetchDays(barber: string, service: string): Promise<DaySlots[]> {
  const from = shopNow().date;
  const { days } = await request<{ days: DaySlots[] }>(`/api/slots?${new URLSearchParams({ barber, service, from, to: addDays(from, CLIENT_HORIZON_DAYS) })}`);
  return days;
}

const nearest = new Map<string, { at: number; result: Promise<NearestDays[]> }>();

/** На странице много карточек, а запрос один. */
export function fetchNearest(service = ""): Promise<NearestDays[]> {
  const saved = nearest.get(service);
  if (saved && Date.now() - saved.at < NEAREST_TTL_MS) return saved.result;
  const result = request<{ barbers: NearestDays[] }>(`/api/slots/nearest${service && `?service=${service}`}`).then(({ barbers }) => barbers);
  nearest.set(service, { at: Date.now(), result });
  result.catch(() => nearest.delete(service));
  return result;
}

export async function signIn(login: string, password: string) {
  const { user } = await request<{ user: { login: string; role: "ADMIN" | "BARBER" } }>("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login, password }) });
  return user;
}

export const signOut = (everywhere: boolean) => request(`/api/auth/logout${everywhere ? "?everywhere=1" : ""}`, { method: "POST" });

export async function sendBooking(payload: BookingPayload, key: string): Promise<SavedBooking> {
  const { booking } = await request<{ booking: SavedBooking }>("/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });
  nearest.clear();
  return booking;
}
