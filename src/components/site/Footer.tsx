import { site } from "@/config/site";

export function Footer() {
  return (
    <footer className="gutter flex flex-wrap items-center justify-between gap-4 py-8 text-steel">
      <p>
        {site.name}, {site.city}
      </p>
      <a href="#main" className="link py-2">
        Наверх
      </a>
    </footer>
  );
}
