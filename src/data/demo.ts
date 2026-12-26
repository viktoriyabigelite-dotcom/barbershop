/** Демонстрационные данные. На Шаге 5 их заменит база данных. */
export type Service = {
  slug: string;
  name: string;
  price: number;
  minutes: number;
  text: string;
  image: string;
  alt: string;
};

export type Barber = {
  slug: string;
  name: string;
  grade: string;
  years: string;
  rating: string;
  nextSlot: string;
  note: string;
  image: string;
};

export type Review = { author: string; barber: string; text: string; rating: number };

export const services: Service[] = [
  { slug: "haircut", name: "Стрижка", price: 150000, minutes: 60, text: "Разбираем форму головы и рост волос, стрижём, моем и показываем, как укладывать дома.", image: "/art/service-cut.webp", alt: "Ножницы и расчёска среди состриженных волос" },
  { slug: "fade", name: "Фейд", price: 120000, minutes: 45, text: "Плавный переход от кожи к длине. Без ступенек и видимых границ.", image: "/art/service-fade.webp", alt: "Машинка для стрижки" },
  { slug: "beard", name: "Борода", price: 90000, minutes: 40, text: "Выстраиваем контур под овал лица, убираем лишнее, смягчаем маслом.", image: "/art/service-beard.webp", alt: "Помазок с густым ворсом" },
  { slug: "shave", name: "Бритьё опасной бритвой", price: 130000, minutes: 50, text: "Горячее полотенце, пена, лезвие и холодный компресс в конце.", image: "/art/service-shave.webp", alt: "Опасная бритва" },
  { slug: "care", name: "Уход и укладка", price: 70000, minutes: 30, text: "Мытьё, массаж головы и укладка, которая доживёт до вечера.", image: "/art/service-care.webp", alt: "Расчёски в банке с дезинфицирующим раствором" },
];

export const barbers: Barber[] = [
  { slug: "timur", name: "Тимур", grade: "Старший барбер", years: "9 лет", rating: "4,9", nextSlot: "Сегодня, 18:30", note: "Объёмные классические стрижки", image: "/art/barber-timur.webp" },
  { slug: "aslan", name: "Аслан", grade: "Барбер", years: "4 года", rating: "4,8", nextSlot: "Сегодня, 19:15", note: "Кропы, фейды, короткая длина", image: "/art/barber-aslan.webp" },
  { slug: "daniyar", name: "Данияр", grade: "Топ-барбер", years: "12 лет", rating: "5,0", nextSlot: "Завтра, 11:00", note: "Бороды и бритьё лезвием", image: "/art/barber-daniyar.webp" },
  { slug: "rustam", name: "Рустам", grade: "Барбер", years: "6 лет", rating: "4,9", nextSlot: "Завтра, 13:45", note: "Кудри и волосы с характером", image: "/art/barber-rustam.webp" },
];

export const reviews: Review[] = [
  { author: "Санжар", barber: "Тимур", rating: 5, text: "Впервые не пришлось объяснять, что я хочу. Тимур посмотрел, задал два вопроса и сделал лучше, чем я просил." },
  { author: "Илья", barber: "Данияр", rating: 5, text: "Борода наконец выглядит как решение, а не как лень. Хожу раз в три недели." },
  { author: "Бекзод", barber: "Рустам", rating: 5, text: "С моими кудрями обычно спорят. Здесь их подстригли так, что утром я просто выхожу из дома." },
  { author: "Артём", barber: "Аслан", rating: 4, text: "Ровный фейд, спокойная музыка, начали минута в минуту. Кофе мог бы быть крепче." },
  { author: "Жасур", barber: "Данияр", rating: 5, text: "Пришёл на бритьё перед свадьбой, теперь прихожу без повода." },
];

export const nearestSlot = { time: "сегодня в 18:30", barber: "Тимур", slug: "timur" };

export const formatPrice = (sum: number) => `${sum.toLocaleString("ru-RU")} сум`;
