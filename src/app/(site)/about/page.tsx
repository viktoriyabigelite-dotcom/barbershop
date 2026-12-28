import Image from "next/image";
import Link from "next/link";
import { site } from "@/config/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ path: "/about", title: "О нас", description: `${site.name}: барбершоп, где слушают, а потом стригут.` });

const visit = [
  { title: "Садитесь", text: "Начинаем в то время, на которое вы записались. Ждать в очереди не придётся." },
  { title: "Говорим", text: "Пара минут на разговор: что носите, что раздражает, сколько готовы укладывать по утрам." },
  { title: "Стрижём", text: "Мастер работает без спешки. Хотите молчать, просто закройте глаза." },
  { title: "Показываем", text: "Моем, укладываем и объясняем, как повторить это дома одной рукой." },
];

export default function AboutPage() {
  return (
    <>
      <section className="gutter pt-36 pb-16 md:pt-48 md:pb-24">
        <h1 className="display text-[clamp(4.5rem,15vw,16rem)]">Сначала слушаем, потом стрижём</h1>
      </section>
      <div className="about-photo relative h-[70svh] md:h-[95svh]">
        <Image src="/art/salon.webp" alt="Зал: красное кресло, зеркало с лампами, полка с флаконами" fill sizes="100vw" className="object-cover" />
      </div>
      <section className="gutter grid gap-10 py-24 md:grid-cols-[1.4fr_1fr] md:gap-[8vw] md:py-40">
        <p className="text-[clamp(1.5rem,2.8vw,2.75rem)] leading-tight font-medium">
          {site.name} значит «локон». Мы назвали барбершоп в честь того, что остаётся на полу, когда лишнее убрано.
        </p>
        <p className="max-w-[52ch] text-lg text-steel">
          Здесь нет одинаковых стрижек по каталогу. Мастера разные: один тянется к ножницам, другой к машинке, третий к опасной бритве. Поэтому на
          сайте мы сначала показываем людей, а уже потом цены.
        </p>
      </section>
      <section aria-labelledby="visit-title" className="bg-bone py-24 text-ink md:py-36">
        <h2 id="visit-title" className="gutter display text-[clamp(3.5rem,10vw,10rem)]">
          Как проходит визит
        </h2>
        <ol className="gutter mt-12 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {visit.map((step) => (
            <li key={step.title}>
              <h3 className="display text-5xl">{step.title}</h3>
              <p className="mt-3 max-w-[34ch]">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="gutter flex flex-wrap items-center gap-x-8 gap-y-5 py-24 md:py-36">
        <Link href="/booking" className="btn min-h-16 px-10 text-lg">
          Записаться
        </Link>
        <Link href="/barbers" className="link py-2">
          Познакомиться с мастерами
        </Link>
      </section>
    </>
  );
}
