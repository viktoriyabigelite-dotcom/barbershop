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
  bookingHref: "/booking",
} as const;
