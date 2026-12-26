# Барбершоп: сайт, Telegram-бот, админ-панель

Готовы Шаги 1–3: сайт с формой записи на демо-данных и база данных (сайт подключится к ней на Шаге 5). Проверить редкие состояния формы: `/booking?demo=taken` (время заняли) и `/booking?demo=error` (ошибка загрузки). План: [tasks.md](tasks.md), требования: [prd.md](prd.md), архитектура: [spec.md](spec.md).

## Запуск

Нужен Node.js 22 или новее.

```powershell
npm install
npm run dev
```

Сайт откроется на http://localhost:3400.

| Команда | Что делает |
|---|---|
| `npm run check` | линтер и проверка типов |
| `npm run build` | сборка |
| `npm test` | тесты, пишут только в тестовую ветку базы |
| `npm run db:migrate` | применяет миграции к рабочей базе |
| `npm run db:seed` | заполняет пустую базу демо-данными, непустую не трогает |
| `npm run db:studio` | открывает таблицы базы в браузере |
| `npm run art` | заново рисует иллюстрации в `public/art` |

## База данных

PostgreSQL в Neon, проект `barbershop`: ветка `main` рабочая, `test` для тестов. Адреса и вход администратора лежат в `.env.local`, образец в `.env.example`. Схема: `prisma/schema.prisma`.

Чтобы направить команду Prisma в тестовую ветку, задайте `DB_TARGET=test`.

Название, адрес и телефон: `src/config/site.ts`. Демо-данные: `src/data/demo.ts`.
