# Барбершоп: сайт, Telegram-бот, админ-панель

Готов Шаг 1: лендинг «Срез». План: [tasks.md](tasks.md), требования: [prd.md](prd.md), архитектура: [spec.md](spec.md).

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
| `npm run art` | заново рисует иллюстрации в `public/art` |

Название, адрес и телефон: `src/config/site.ts`. Демо-данные: `src/data/demo.ts`.
