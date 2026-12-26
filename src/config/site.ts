/** Название, адрес и контакты. Меняются только здесь. */
export const site = {
  name: "ZULF",
  tagline: "Барбершоп в Ташкенте",
  city: "Ташкент",
  address: "ул. Примерная, 12",
  phone: "+998 00 000-00-00",
  phoneHref: "tel:+998000000000",
  hours: [
    { days: "Понедельник – пятница", time: "10:00 – 21:00" },
    { days: "Суббота – воскресенье", time: "10:00 – 20:00" },
  ],
  map: { lat: 41.3111, lon: 69.2797 },
  /** Имя бота без @. Появится на Шаге 9. */
  telegramBot: null as string | null,
} as const;

export const navigation = [
  { href: "/services", label: "Услуги" },
  { href: "/barbers", label: "Мастера" },
  { href: "/about", label: "О нас" },
  { href: "/contacts", label: "Контакты" },
] as const;

export const OPENING_MINUTES = 10 * 60;
/** 0 = воскресенье, 6 = суббота. */
export const closingMinutes = (weekday: number) => (weekday % 6 === 0 ? 20 : 21) * 60;
