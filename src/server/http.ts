import { z } from "zod";
import { BookingError, type BookingErrorCode } from "./booking/errors";

const STATUS: Record<BookingErrorCode, number> = {
  SLOT_TAKEN: 409,
  BARBER_UNAVAILABLE: 409,
  NOT_ACTIVE: 409,
  TOO_LATE: 409,
  VALIDATION: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  BUSY: 503,
};

/** Цены, время и записи всегда свежие: промежуточные кэши их не хранят. */
export const json = (body: unknown, init: ResponseInit = {}) => {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return Response.json(body, { ...init, headers });
};

function failure(error: unknown) {
  if (error instanceof BookingError) {
    const { code, message, details } = error;
    const retryAfter = details?.retryAfter;
    return json({ error: { code, message, details } }, { status: STATUS[code], headers: typeof retryAfter === "number" ? { "Retry-After": String(retryAfter) } : undefined });
  }
  // Подробности остаются в журнале сервера, наружу уходит только общий текст.
  console.error(error);
  return json({ error: { code: "INTERNAL", message: "Что-то пошло не так, попробуйте ещё раз" } }, { status: 500 });
}

/** Обёртка обработчика: любая ошибка превращается в { error: { code, message, details? } }. */
export function route<Context>(handler: (request: Request, context: Context) => Promise<Response>) {
  return async (request: Request, context: Context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      return failure(error);
    }
  };
}

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
  throw new BookingError("VALIDATION", fields[0]?.message, { fields });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BookingError("VALIDATION", "Тело запроса должно быть в формате JSON");
  }
}

/** На Vercel этот заголовок ставит сама платформа, клиент его подделать не может. */
export const clientIp = (request: Request) => request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
