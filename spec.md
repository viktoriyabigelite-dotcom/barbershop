# SPEC: техническая спецификация

Основа: [prd.md](prd.md). План работ: [tasks.md](tasks.md).

## 1. Стек

| Слой | Решение | Почему |
|---|---|---|
| Приложение | Next.js 16 (App Router), TypeScript strict, Tailwind CSS 4 | требование |
| БД | Neon PostgreSQL + Prisma **7.10.x** (версия закреплена) | Prisma 8 вышла с другим API и форматом миграций; в 7 обычные SQL-миграции, что удобно для `EXCLUDE` |
| Драйвер | `@prisma/adapter-pg`, pooled URL; миграции через direct URL | нужны интерактивные транзакции |
| Бот | grammY, webhook | требование |
| ИИ | `@anthropic-ai/sdk`, `claude-haiku-5-5`, tool use со `strict: true` | быстрый и дешёвый: от $0.10 / $0.50 за 1 млн токенов |
| Анимация | собственный WebGL2, CSS, Lenis; только на сайте | GSAP и OGL не понадобились: без них страница легче |
| Файлы | Vercel Blob | на Vercel нет постоянного диска |
| Проверка данных | Zod | одна схема на форму и API |
| Пароли, JWT | argon2id, `jose` | |
| Тесты | Vitest, Playwright | |
| Планировщик | Upstash QStash, каждые 5 минут | cron на Vercel Hobby работает не чаще раза в сутки |

## 2. Структура

```
src/
  app/
    (site)/            /, /services, /barbers, /barbers/[slug], /booking, /about, /contacts
    admin/  barber/  login/  tg/
    api/               см. раздел 6
  components/          ui, site, booking, admin, barber, tg
  server/
    db.ts
    auth/              сессии, RBAC, initData
    booking/           slots.ts (чистые функции), service.ts (единый метод записи)
    payments/          счёт, pre_checkout, successful_payment
    notifications/     планирование и отправка
    bot/               handlers, keyboards, ai/
    analytics/
  config/site.ts       название, адрес, телефон, режим работы
prisma/                schema.prisma, migrations, seed.ts
```

Route handlers только проверяют вход и права. Вся логика в `src/server`.

## 3. Дизайн лендинга

### 3.1. Что взято из референсов
Берём приёмы, а не код и не картинки: всё пишется с нуля под барбершоп.

| Референс | Приём | Как применяем |
|---|---|---|
| [Rootsong](https://supply.madebyoversight.com/sections/rootsong) | объект собран из сотен мелких штрихов на тёмном фоне | название из тысяч волосков в hero |
| [Condensation](https://supply.madebyoversight.com/sections/condensation) | запотевшее стекло протирается курсором | запотевшее зеркало в блоке атмосферы |
| [Joiner](https://supply.madebyoversight.com/sections/joiner) | кадр собран из сдвинутых фрагментов | работы мастеров, разрезанные на полосы |
| [Ice Fracture Hero](https://recent.design/i/ld870xq-ice-fracture-hero-animation) | крупный текст и один объект, который разрушается и собирается | волоски срезаются и отрастают |
| [Calendly Pinned Scroll](https://recent.design/i/s9khfmu-calendly-pinned-scroll) | панель закреплена, содержимое меняется при прокрутке | блок услуг |

### 3.2. Концепция «Срез»
**Главный экран:** название барбершопа выложено тысячами волосков. Курсор или палец работает как бритва: волоски срезаются, падают и медленно отрастают. Это единственный яркий трюк первого экрана, остальное спокойно.

| Токен | Значение | Роль |
|---|---|---|
| `ink` | `#0B0D10` | фон |
| `graphite` | `#15191E` | поверхности |
| `steel` | `#AEB9C2` | вторичный текст, тонкие линии |
| `bone` | `#ECE7DF` | основной текст, волоски |
| `tonic` | `#2FB7C4` | акцент: цвет раствора, в котором барберы держат расчёски |

Шрифты с кириллицей: **Sofia Sans Extra Condensed** (крупные заголовки), **Golos Text** (текст и интерфейс).

| Блок | Движение |
|---|---|
| Hero | волоски и срез; рядом ближайшее свободное время и кнопка записи |
| Услуги | закреплённая панель: при прокрутке меняются услуга, фото, цена и длительность |
| Мастера | портреты из вертикальных полос, при наведении полосы сходятся в целый кадр; на телефоне свайп |
| Атмосфера | запотевшее зеркало: протираешь и видишь зал; при прокрутке очищается само |
| Отзывы | слайдер с перетаскиванием и кнопками |
| Контакты | карта грузится при приближении, крупная кнопка записи |

### 3.3. Техника и ограничения
- Портреты, предметы и зал пока нарисованы кодом (`npm run art`). Настоящие фото кладутся в `public/art` под теми же именами.
- Волоски и зеркало: собственный код на WebGL2, загружаются отдельно, после текста и кнопки. Вне экрана отрисовка останавливается.
- Без WebGL, на слабом устройстве и при `prefers-reduced-motion` показывается статичное изображение с тем же содержанием.
- Название есть в HTML обычным текстом: его читают поисковики и экранные дикторы.
- На телефоне волосков меньше; срез не мешает вертикальной прокрутке.
- Остальные анимации: только `transform`, `opacity`, `clip-path`.
- Всё доступно с клавиатуры, фокус виден, кнопка записи есть на любом экране.

## 4. Модель данных

Деньги: целое число **тийинов** (1 сум = 100). Время: `timestamptz` в UTC, расчёт дней в `Asia/Tashkent`. Часы внутри дня: минуты от полуночи. Названия таблиц в БД во множественном числе (`bookings`).

| Таблица | Главные поля |
|---|---|
| `User` | login (уник.), passwordHash, role ADMIN/BARBER, isActive, tokenVersion |
| `Barber` | userId?, slug (уник.), name, nameDative, grade, headline, experienceFrom, bio, approach, tags[], photoUrl, telegramChatId?, sortOrder, isActive |
| `PortfolioImage` | barberId, url, alt, sortOrder |
| `ServiceCategory` | name, sortOrder |
| `Service` | categoryId, slug, name, durationMin, price, isActive |
| `BarberService` | barberId + serviceId (уник.), priceOverride?, durationOverride? |
| `WorkSchedule` | barberId + weekday (уник.), startMin, endMin, breakStart?, breakEnd?, isWorking |
| `ScheduleException` | barberId, type, dateFrom, dateTo, startMin?, endMin?, status REQUESTED/APPROVED/REJECTED, comment |
| `Client` | name, phone? (E.164, уник.), telegramUserId? (уник.), telegramChatId? |
| `Booking` | см. ниже |
| `Payment` | bookingId, status, amount, currency, invoicePayload (уник.), telegramChargeId? (уник.), providerChargeId?, paidAt, refundNote |
| `Review` | bookingId (уник.), barberId, rating 1–5, text?, isPublished, adminReply? |
| `ClientNote` | barberId, clientId, text |
| `NotificationLog` | bookingId, type, revision, status, attempts, sentAt, error |
| `TelegramUpdate` | updateId (PK), receivedAt |
| `BotConversation` | chatId (PK), state JSON, history JSON, expiresAt |
| `AuditLog` | userId, action, entity, entityId, createdAt |
| `RateLimit` | key + windowStart (уник.), count |

**Booking:** idempotencyKey (уник.), barberId, serviceId, clientId, startsAt, endsAt, status, source (SITE/MINI_APP/BOT/ADMIN), paymentMode (ONLINE/ON_SITE), снимок priceAmount и durationMin, holdExpiresAt?, linkToken (уник., случайный), revision, clientConfirmedAt?, cancelledBy?, cancelReason?.

### 4.1. Статусы записи

```
PENDING ──оплата──> CONFIRMED ──> COMPLETED
   │                    ├───────> NO_SHOW
   ├─ 15 мин ─> EXPIRED └───────> CANCELLED
   └──────────> CANCELLED
```
Запись с оплатой на месте сразу создаётся как `CONFIRMED`. Время занимают только `PENDING` и `CONFIRMED`.

### 4.2. Защита от двойной записи

Добавляется в SQL-миграцию вручную:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "bookings"
  ADD CONSTRAINT booking_time_valid CHECK (ends_at > starts_at),
  ADD CONSTRAINT booking_no_overlap EXCLUDE USING gist (
    barber_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status IN ('PENDING', 'CONFIRMED'));
```
Там же проверки длительности, цен, графика, телефона и оценки. Полный текст: `prisma/migrations`. Колонки в БД в snake_case через `@map`.

## 5. Слоты и единый метод записи

### 5.1. Генератор слотов
`getAvailableSlots({ barberId, serviceId, from, to })`, чистая функция расчёта без обращений к БД:
1. Окно дня берётся из `WorkSchedule`; `CUSTOM_HOURS` заменяет его и может открыть выходной.
2. `DAY_OFF`, `VACATION`, `SICK_LEAVE` закрывают день и важнее `CUSTOM_HOURS`.
3. Вычитаются обед, `EXTRA_BREAK` и активные записи. `PENDING` с истёкшим `holdExpiresAt` не считается.
4. Шаг начала 15 минут. Услуга должна помещаться в свободный отрезок целиком.
5. Для клиентов начало не раньше чем через 30 минут и не дальше 30 дней.

Учитываются только исключения со статусом `APPROVED`.

### 5.2. `createBooking`: единственная точка создания
Используют сайт, Mini App, бот, ИИ-агент и админка. В одной транзакции:
1. `pg_advisory_xact_lock` по мастеру. Ту же блокировку берут перенос и изменение графика, поэтому запись не попадёт в только что утверждённый выходной.
2. Просроченные `PENDING` этого мастера переводятся в `EXPIRED`.
3. Повторная проверка: мастер и услуга активны, связаны, слот есть в расчёте.
4. Вставка записи, для ONLINE с `holdExpiresAt = now + 15 мин`.
5. Нарушение `booking_no_overlap` (SQLSTATE `23P01`) превращается в `409 SLOT_TAKEN`.

Запрос несёт `Idempotency-Key`: повторное нажатие возвращает ту же запись.
Перенос меняет время **той же** записи одним `UPDATE` и увеличивает `revision`. При конфликте старое время остаётся за клиентом.

### 5.3. Ошибки API
`{ error: { code, message, details? } }`

| Код | HTTP | Когда |
|---|---|---|
| `SLOT_TAKEN` | 409 | время заняли; в `details` свежие слоты |
| `BARBER_UNAVAILABLE` | 409 | выходной, отпуск, больничный; в `details.nextAvailable` ближайшая дата |
| `VALIDATION` | 422 | неверные данные |
| `UNAUTHORIZED` / `FORBIDDEN` | 401 / 403 | нет входа / чужие данные |
| `NOT_FOUND` | 404 | записи нет |
| `NOT_ACTIVE` | 409 | запись уже завершена, отменена или просрочена |
| `TOO_LATE` | 409 | до визита меньше 2 часов |
| `RATE_LIMITED` | 429 | слишком много запросов |
| `BUSY` | 503 | очередь к мастеру не успела подойти, запрос можно повторить с тем же ключом |

## 6. API

| Группа | Маршруты |
|---|---|
| Публичные | `GET /api/services`, `/api/barbers`, `/api/barbers/[slug]`, `/api/slots`, `/api/slots/nearest`; `POST /api/bookings` |
| Mini App | `POST /api/tg/session`; `GET /api/tg/bookings`; `POST /api/tg/bookings/[id]/reschedule`, `/cancel`, `/invoice` |
| Вход | `POST /api/auth/login`, `/logout`; `GET /api/auth/me` |
| Админ | `/api/admin/{barbers,services,schedules,exceptions,bookings,reviews,payments,analytics}` |
| Мастер | `/api/barber/{bookings,clients,notes,schedule,exceptions,profile,portfolio,stats}` |
| Служебные | `POST /api/telegram/webhook`, `/api/cron/notifications` |

**Публичные маршруты.** Мастер и услуга передаются по `slug`, дата и время строками по Ташкенту, цены в тийинах.
- `GET /api/slots?barber=&service=&from=&to=`: до 31 дня, ответ `{ price, durationMin, days: [{ date, isWorking, times }] }`.
- `GET /api/slots/nearest?service=`: три ближайших свободных дня каждого мастера, ответ `{ barbers: [{ barber, name, days: [{ date, times }] }] }`. Без услуги ищется свободный час.
- `POST /api/bookings` с заголовком `Idempotency-Key` (UUID): `{ barber, service, date, time, name, phone, paymentMode }`.
- Ответ 409 содержит `details: { date, times, nextAvailable }`, 422 содержит `details.fields`, 429 содержит `Retry-After`.
- Лимиты на запись: 30 попыток за 10 минут с одного IP, 10 в час на один телефон.

**Каталог в админке.** Обёртка `catalogRoute` пускает только ADMIN и после правки сбрасывает кэш сайта.
- `POST /barbers`, `PUT /barbers/[id]` (анкета и услуги), `PATCH /barbers/[id]` (`isActive`), `PUT /barbers/[id]/access` (логин и пароль мастера).
- `PUT /barbers/[id]/photo`; `POST` и `PUT /barbers/[id]/portfolio` (новое фото; подписи и порядок), `DELETE /barbers/[id]/portfolio/[imageId]`.
- `POST /services`, `PUT` и `PATCH /services/[id]`, `PUT` и `DELETE /services/[id]/photo`.
- Мастеров и услуги не удаляют, а отключают: записи и отзывы сохраняются. Новый мастер скрыт, для показа нужны портрет и действующая услуга.

## 7. Авторизация и безопасность
- **Админ и мастер:** JWT на 12 часов в cookie `httpOnly; Secure; SameSite=Lax`. На каждом запросе из БД сверяются `isActive` и `tokenVersion`, поэтому отключённый мастер теряет доступ сразу.
- **Выход:** обычный стирает cookie на устройстве; «на всех устройствах» увеличивает `tokenVersion`. Смена пароля делает то же.
- **Подбор пароля:** 20 попыток за 15 минут с одного IP и на один логин. Ответ не показывает, что именно неверно.
- **Запросы на изменение** принимаются только с того же сайта: проверяется `Origin`.
- **Журнал:** `AuditLog` через `audit()`; входы, неудачные входы, выходы, смена пароля и все изменения в админке.
- **RBAC:** `requireRole()` в каждом обработчике, `requirePage()` в каждой закрытой странице. Для BARBER `barberId` берётся из сессии, никогда из запроса.
- **Mini App:** `secret = HMAC_SHA256(key="WebAppData", message=botToken)`; строка из всех полей, кроме `hash`, по алфавиту через `\n`; сравнение за постоянное время; `auth_date` не старше 1 часа. Затем короткая сессия.
- **Webhook:** проверка `X-Telegram-Bot-Api-Secret-Token`. **Cron:** `Authorization: Bearer CRON_SECRET`.
- **Привязка:** `linkToken` от 128 бит, одноразовый, действует до начала визита.
- Телефон, введённый на сайте, не подтверждён: по нему чужие записи не показываются.
- Лимиты на вход, создание записи и сообщения ИИ хранятся в Postgres.
- Загрузка: только JPEG, PNG, WebP до 4 МБ. Сервер определяет тип по содержимому, пересохраняет фото в WebP без скрытых данных и сам создаёт адрес в Vercel Blob. Прежний файл удаляется.

## 8. Telegram-бот

### 8.1. Webhook
1. Проверка секрета, запись `updateId`. Повтор сразу получает 200.
2. `pre_checkout_query` обрабатывается синхронно: Telegram ждёт ответ не более 10 секунд.
3. ИИ выполняется через `after()` после ответа 200, в чате виден статус «печатает».

### 8.2. Кнопки
`callback_data` ограничен 64 байтами, поэтому в нём короткий код действия и id, а выбор хранится в `BotConversation`. Перед каждым действием проверяется, что запись принадлежит этому пользователю Telegram.

### 8.3. ИИ-агент
| Инструмент | Действие |
|---|---|
| `list_services`, `list_barbers` | справочник |
| `find_slots` | свободное время по услуге, мастеру, дате, части дня |
| `get_my_bookings` | записи этого пользователя |
| `show_options` | показать до 6 вариантов inline-кнопками |
| `propose_booking` | карточка «Подтвердить / Изменить» |

- Инструмента создания записи **нет**. Её создаёт `createBooking` после нажатия «Подтвердить». Это защищает от ошибок модели и от подмены инструкций в сообщении.
- Инструменты выполняются, только если `stop_reason` равен `tool_use`; все id повторно проверяются на сервере.
- До 5 вызовов инструментов на сообщение, история до 12 сообщений, до 30 сообщений на пользователя в сутки.
- В модель не передаются телефон, фамилия и заметки мастера.
- Ошибка или таймаут 20 с: «Давайте выберем кнопками» и обычный сценарий.

**Когда время недоступно**

| Причина | Сообщение | Кнопки |
|---|---|---|
| время занято | «На 18:00 к Тимуру уже записались» | ближайшие слоты, «Другое время», «Другой день», «Другой мастер» |
| выходной, отпуск, больничный | «Тимур в этот день не работает» (без причины) | ближайшая дата, «Другой день», «Другой мастер» |
| слот заняли во время подтверждения | «Это время только что заняли» | свежие слоты |

## 9. Оплата Paycom через Telegram

Используется Telegram Payments: в BotFather есть подключение **Paycom.Uz** в вариантах Test и Live. Merchant API не нужен.

```
createBooking(PENDING, 15 мин) → sendInvoice (бот) / createInvoiceLink + openInvoice (Mini App)
  → pre_checkout_query → successful_payment → CONFIRMED → «Вы записаны»
```
1. `invoicePayload` случайный, сумма в тийинах, валюта `UZS`.
2. На `pre_checkout_query` проверяются запись, сумма, статус и срок. Если всё верно, удержание продлевается на 5 минут; иначе отказ с понятным текстом.
3. `successful_payment` обрабатывается один раз: `telegramChargeId` уникален, платёж и статус меняются в одной транзакции.
4. Деньги пришли после снятия брони: если время свободно, запись восстанавливается. Если занято, платёж получает `REFUND_REQUIRED`, администратор и клиент получают сообщение.
5. Mini App считает запись оплаченной только по данным сервера, а не по ответу `openInvoice`.
6. Возврат выполняется вручную в Payme Business и отмечается в админке.
7. Telegram задаёт минимум платежа, сейчас около 12 981 сум, он зависит от курса. Админка предупреждает о меньшей цене.

Запись с сайта с онлайн-оплатой ведёт на `t.me/<бот>?start=booking_<token>`, где бот присылает счёт.

## 10. Уведомления

`POST /api/cron/notifications` каждые 5 минут:
1. снимает просроченные `PENDING`;
2. напоминает за 24 часа (кнопки «Подтвердить», «Перенести», «Отменить») и за 1 час;
3. просит отзыв при `COMPLETED` или через 30 минут после окончания `CONFIRMED`;
4. повторяет неудачные отправки, до 3 попыток;
5. удаляет старые строки `RateLimit`.

Если запись создана меньше чем за 24 часа, суточное напоминание не отправляется.

**Идемпотентность.** Сначала вставляется строка `NotificationLog`, затем отправляется сообщение. Уникальность: `bookingId + type + revision`.
**Отличие от ТЗ:** там `bookingId + type`. С таким ключом после переноса записи напоминания о новом времени никогда не ушли бы. `revision` меняется только при переносе, поэтому дубли по-прежнему невозможны.
Тип включает получателя: `CLIENT_CREATED`, `BARBER_CREATED`, `CLIENT_REMINDER_24H` и так далее.
Если процесс прервался во время отправки, сообщение помечается неясным и не повторяется: лучше пропуск, чем дубль.

**Отзыв:** кнопки 1–5, затем просьба о комментарии с «Пропустить». На сайте появляется после публикации администратором.

## 11. Аналитика

| Показатель | Формула |
|---|---|
| Выручка факт | сумма `priceAmount` по COMPLETED |
| Прогноз | сумма по CONFIRMED |
| Загрузка | минуты CONFIRMED + COMPLETED + NO_SHOW / рабочие минуты за вычетом перерывов и исключений |
| Отмены, % | CANCELLED / все записи, кроме EXPIRED |
| Неявки, % | NO_SHOW / (COMPLETED + NO_SHOW) |
| Возвращаемость | клиенты с ≥ 2 COMPLETED за всё время / клиенты с ≥ 1 COMPLETED, среди посетивших в периоде |
| Тепловая карта | день недели × час начала |

Период считается по `startsAt` в `Asia/Tashkent`.

## 12. График мастера: права
Мастер сам добавляет `EXTRA_BREAK`. `DAY_OFF`, `VACATION`, `SICK_LEAVE`, `CUSTOM_HOURS` уходят администратору как запрос. Если исключение задевает активные записи, система показывает их список и требует перенести или отменить до утверждения.

## 13. Переменные окружения
`DATABASE_URL`, `DIRECT_URL`, `TEST_DATABASE_URL`, `TEST_DIRECT_URL`, `SHADOW_DATABASE_URL`, `JWT_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_PAYMENT_TOKEN`, `NEXT_PUBLIC_BOT_USERNAME`, `NEXT_PUBLIC_APP_URL`, `ANTHROPIC_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`, `ADMIN_LOGIN`, `ADMIN_PASSWORD`.
В git попадает только `.env.example` без значений.

## 14. Проверки
- После каждого шага: `npm run check` (ESLint, `tsc --noEmit`, unit-тесты) и `npm run build`.
- Тест на 20 параллельных записей идёт на настоящем PostgreSQL в отдельной ветке Neon, а не на имитации.
- E2E в последнем шаге.

## 15. Риски
| Риск | Что делаем |
|---|---|
| Подключение Live в Paycom требует активного бизнеса в Payme Business | разработка на Test, подключение начать заранее |
| Условия бесплатного тарифа Vercel для коммерческого сайта не подтверждены | проверить условия перед запуском |
| Тяжёлые анимации на слабых телефонах | упрощённая версия на мобильных, замер в Шаге 1 |
| Ошибки ИИ | запись только по кнопке, есть сценарий без ИИ |

## 16. Источники
[Payme: Telegram-бот](https://developer.help.paycom.uz/telegram-bot/) · [Telegram Payments](https://core.telegram.org/bots/payments) · [Telegram Mini Apps](https://core.telegram.org/bots/webapps) · [Vercel Cron](https://vercel.com/docs/cron-jobs/usage-and-pricing) · [Neon btree_gist](https://neon.com/docs/extensions/btree_gist) · [Prisma 8: отличия от 7](https://www.prisma.io/docs/orm/coming-from-prisma-orm-7.md) · [Claude Haiku 5.5](https://platform.claude.com/docs/en/models/haiku-5-5/overview)
