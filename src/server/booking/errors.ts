/** Отказы записи (spec.md, раздел 5.3). Текст можно показывать клиенту. */
const MESSAGES = {
  SLOT_TAKEN: "Это время уже недоступно, выберите другое",
  BARBER_UNAVAILABLE: "Мастер в этот день не работает",
  VALIDATION: "Проверьте данные записи",
  UNAUTHORIZED: "Войдите, чтобы продолжить",
  FORBIDDEN: "Нет доступа к этой записи",
  NOT_FOUND: "Запись не найдена",
  NOT_ACTIVE: "Запись уже завершена, отменена или просрочена",
  TOO_LATE: "До визита меньше 2 часов, позвоните в барбершоп",
  RATE_LIMITED: "Слишком много попыток, подождите немного",
  BUSY: "Сейчас много записей одновременно, попробуйте ещё раз",
} as const;

export type BookingErrorCode = keyof typeof MESSAGES;

export class BookingError extends Error {
  constructor(
    readonly code: BookingErrorCode,
    message: string = MESSAGES[code],
    /** Подсказка для интерфейса: свободное время, неверные поля, сколько ждать. */
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "BookingError";
  }
}
