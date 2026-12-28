/** Отказы записи (spec.md, раздел 5.3). Текст можно показывать клиенту. */
const MESSAGES = {
  SLOT_TAKEN: "Это время уже недоступно, выберите другое",
  BARBER_UNAVAILABLE: "Мастер в этот день не работает",
  VALIDATION: "Проверьте данные записи",
  FORBIDDEN: "Нет доступа к этой записи",
  NOT_FOUND: "Запись не найдена",
  NOT_ACTIVE: "Запись уже завершена, отменена или просрочена",
  TOO_LATE: "До визита меньше 2 часов, позвоните в барбершоп",
} as const;

export type BookingErrorCode = keyof typeof MESSAGES;

export class BookingError extends Error {
  constructor(
    readonly code: BookingErrorCode,
    message: string = MESSAGES[code],
  ) {
    super(message);
    this.name = "BookingError";
  }
}
