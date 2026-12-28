/** Демонстрационные данные для prisma/seed.ts. Страницы берут каталог из базы. */
export type Service = {
  slug: string;
  name: string;
  category: string;
  price: number;
  minutes: number;
  text: string;
  image?: string;
  alt?: string;
};

export type Work = { image: string; alt: string };

export type Barber = {
  slug: string;
  name: string;
  /** Дательный падеж: «к Тимуру». */
  nameTo: string;
  grade: string;
  years: string;
  rating: string;
  note: string;
  bio: string;
  approach: string;
  tags: string[];
  image: string;
  works: Work[];
  /** Услуги мастера. Число заменяет базовую цену. */
  services: Record<string, number | null>;
  /** Выходные: 0 = воскресенье. */
  daysOff: number[];
};

export type Review = { author: string; barber: string; text: string; rating: number };

export const services: Service[] = [
  { slug: "haircut", category: "Стрижка", name: "Стрижка", price: 150000, minutes: 60, text: "Разбираем форму головы и рост волос, стрижём, моем и показываем, как укладывать дома.", image: "/art/service-cut.webp", alt: "Ножницы и расчёска среди состриженных волос" },
  { slug: "fade", category: "Стрижка", name: "Фейд", price: 120000, minutes: 45, text: "Плавный переход от кожи к длине. Без ступенек и видимых границ.", image: "/art/service-fade.webp", alt: "Машинка для стрижки" },
  { slug: "buzz", category: "Стрижка", name: "Под машинку", price: 80000, minutes: 30, text: "Одна или две насадки, ровная окантовка." },
  { slug: "kids", category: "Стрижка", name: "Детская стрижка", price: 100000, minutes: 45, text: "Для тех, кому трудно сидеть спокойно. Никуда не торопимся." },
  { slug: "beard", category: "Борода и бритьё", name: "Борода", price: 90000, minutes: 40, text: "Выстраиваем контур под овал лица, убираем лишнее, смягчаем маслом.", image: "/art/service-beard.webp", alt: "Помазок с густым ворсом" },
  { slug: "shave", category: "Борода и бритьё", name: "Бритьё опасной бритвой", price: 130000, minutes: 50, text: "Горячее полотенце, пена, лезвие и холодный компресс в конце.", image: "/art/service-shave.webp", alt: "Опасная бритва" },
  { slug: "combo", category: "Борода и бритьё", name: "Стрижка и борода", price: 210000, minutes: 90, text: "Полный образ за один визит, дешевле, чем по отдельности." },
  { slug: "care", category: "Уход", name: "Уход и укладка", price: 70000, minutes: 30, text: "Мытьё, массаж головы и укладка, которая доживёт до вечера.", image: "/art/service-care.webp", alt: "Расчёски в банке с дезинфицирующим раствором" },
  { slug: "tone", category: "Уход", name: "Камуфляж седины", price: 110000, minutes: 40, text: "Приглушаем седину так, чтобы вопросов не возникало." },
];

export const popularServices = services.filter((service) => service.image);
export const serviceCategories = [...new Set(services.map((service) => service.category))];

const work = (barber: string, alts: string[]): Work[] => alts.map((alt, index) => ({ image: `/art/work-${barber}-${index + 1}.webp`, alt }));

export const barbers: Barber[] = [
  {
    slug: "timur", name: "Тимур", nameTo: "Тимуру", grade: "Старший барбер", years: "9 лет", rating: "4,9",
    note: "Объёмные классические стрижки",
    bio: "Тимур любит волосы, у которых есть длина: помпадур, боковой пробор, мягкий объём на макушке. Стрижёт в основном ножницами.",
    approach: "Сначала смотрит, как волосы лежат без укладки. Если форма держится только на воске, значит, стрижка не готова.",
    tags: ["Помпадур", "Боковой пробор", "Ножницы", "Укладка"],
    image: "/art/barber-timur.webp",
    works: work("timur", ["Зачёсанная назад стрижка с объёмом", "Классика с мягким переходом, вид сзади", "Боковой пробор и короткая борода", "Удлинённая классика, вид сзади"]),
    services: { haircut: 180000, fade: 140000, kids: null, combo: 240000, care: null, tone: null },
    daysOff: [1],
  },
  {
    slug: "aslan", name: "Аслан", nameTo: "Аслану", grade: "Барбер", years: "4 года", rating: "4,8",
    note: "Кропы, фейды, короткая длина",
    bio: "Аслан работает на коротких длинах, где видна каждая ошибка. Чистый фейд, ровная чёлка, точный контур.",
    approach: "Делает переход в три прохода и проверяет его при разном свете. Говорит мало, стрижёт быстро.",
    tags: ["Фейд", "Кроп", "Машинка", "Окантовка"],
    image: "/art/barber-aslan.webp",
    works: work("aslan", ["Высокий фейд, вид сзади", "Текстурный кроп с короткой чёлкой", "Стрижка под насадку с переходом, вид сзади", "Короткая стрижка и аккуратная борода"]),
    services: { haircut: null, fade: null, buzz: null, kids: null, beard: null, combo: null },
    daysOff: [3],
  },
  {
    slug: "daniyar", name: "Данияр", nameTo: "Данияру", grade: "Топ-барбер", years: "12 лет", rating: "5,0",
    note: "Бороды и бритьё лезвием",
    bio: "К Данияру идут с бородой, которая вышла из-под контроля, и уходят с бородой, на которую оборачиваются. Бреет опасной бритвой.",
    approach: "Строит форму бороды от скул, а не от подбородка. На бритьё просит не планировать ничего впритык.",
    tags: ["Борода", "Опасная бритва", "Усы", "Уход"],
    image: "/art/barber-daniyar.webp",
    works: work("daniyar", ["Плотная борода средней длины и усы", "Седая борода и зачёсанные волосы", "Длинная борода с очками", "Короткая классика, вид сзади"]),
    services: { haircut: 200000, beard: 130000, shave: 170000, combo: 280000, tone: null },
    daysOff: [0, 2],
  },
  {
    slug: "rustam", name: "Рустам", nameTo: "Рустаму", grade: "Барбер", years: "6 лет", rating: "4,9",
    note: "Кудри и волосы с характером",
    bio: "Рустам сам кудрявый и знает, почему такие волосы боятся стричь. Работает с завитком, а не против него.",
    approach: "Стрижёт по сухому, чтобы видеть, куда завиток прыгнет на самом деле. Потом моет и поправляет.",
    tags: ["Кудри", "Текстура", "Стрижка по сухому", "Уход"],
    image: "/art/barber-rustam.webp",
    works: work("rustam", ["Кудри с мягким переходом, вид сзади", "Объёмные светлые кудри", "Короткие тугие кудри", "Афротекстура с высоким переходом, вид сзади"]),
    services: { haircut: null, fade: null, kids: null, beard: null, care: null },
    daysOff: [4],
  },
];

export const reviews: Review[] = [
  { author: "Санжар", barber: "timur", rating: 5, text: "Впервые не пришлось объяснять, что я хочу. Тимур посмотрел, задал два вопроса и сделал лучше, чем я просил." },
  { author: "Илья", barber: "daniyar", rating: 5, text: "Борода наконец выглядит как решение, а не как лень. Хожу раз в три недели." },
  { author: "Бекзод", barber: "rustam", rating: 5, text: "С моими кудрями обычно спорят. Здесь их подстригли так, что утром я просто выхожу из дома." },
  { author: "Артём", barber: "aslan", rating: 4, text: "Ровный фейд, спокойная музыка, начали минута в минуту. Кофе мог бы быть крепче." },
  { author: "Жасур", barber: "daniyar", rating: 5, text: "Пришёл на бритьё перед свадьбой, теперь прихожу без повода." },
  { author: "Денис", barber: "timur", rating: 5, text: "Через месяц стрижка всё ещё держит форму. Раньше хватало на неделю." },
  { author: "Камрон", barber: "aslan", rating: 5, text: "Попросил коротко и чётко. Получил коротко и чётко." },
  { author: "Азиз", barber: "rustam", rating: 5, text: "Стрижка по сухому сначала удивила, а потом всё стало понятно. Завиток лежит как надо." },
];

export const findService = (slug: string | null) => services.find((service) => service.slug === slug);
export const findBarber = (slug: string | null) => barbers.find((barber) => barber.slug === slug);

export const priceFor = (service: Service, barber?: Barber) => barber?.services[service.slug] ?? service.price;
export const minPrice = (service: Service) =>
  Math.min(...barbers.filter((barber) => service.slug in barber.services).map((barber) => priceFor(service, barber)));
export const servicesOf = (barber: Barber) => services.filter((service) => service.slug in barber.services);

export const formatPrice = (sum: number) => `${sum.toLocaleString("ru-RU")} сум`;
