# Education Space — Навчальна платформа передачі файлів, конспектів та завдань

Легкий веб-застосунок для викладача та навчальних груп (`JavaScript(12:00)`, `JavaScript(14:30)`, `C#(10:00)` тощо), який поєднує швидку передачу файлів і коду, ведення конспектів у Markdown, облік пройдених завдань та керування доступом груп.

## Основні можливості

- **Легкі акаунти учнів:** викладач створює учням логін і пароль та прив'язує до групи. Учні входять з будь-якого пристрою.
- **Уроки та теми:** структурований список уроків у групі з теорією у форматі Markdown (швидке редагування в браузері або імпорт `.md` файлу), вкладеними файлами та завданнями.
- **Завдання:** довільна нумерація (`1.1`, `1.2`, `1`, `2`), початковий код із кнопкою швидкого копіювання, прикріплені архіви/файли, статус **«Пройдено на уроці»** та нотатки викладача.
- **Окрема сторінка «Конспекти»:** швидкий доступ до всіх конспектів групи з пошуком без завдань і зайвих елементів.
- **Приватна передача (учень → викладач):** учень може надіслати текст/код або файл викладачу (інші учні не бачать).
- **Перемикачі доступу для кожної групи (Toggles):**
  - дозвіл на перегляд конспектів і матеріалів (зручно закривати під час перевірки знань);
  - дозвіл на надсилання файлів/повідомлень викладачу.
- **Абстракція зберігання файлів (`StorageProvider`):** локальна папка `./uploads` для розробки або Cloudflare R2 / S3 для продакшену.

## Технологічний стек

- **Backend:** Node.js, TypeScript, Express, Prisma ORM, PostgreSQL, JWT, Multer, AWS SDK v3 (`@aws-sdk/client-s3`)
- **Frontend:** React 18, TypeScript, Vite, React Router, `react-markdown`, `remark-gfm`, `rehype-highlight`

---

## Локальний запуск (розробка)

### 1. Вимоги
- Node.js 20+ (або 24+)
- PostgreSQL (локально або хмарна БД, наприклад Neon / Supabase / Render Postgres)

### 2. Налаштування змінних середовища
Скопіюйте приклад конфігурації у `server/.env`:

```bash
cp server/.env.example server/.env
```

Заповніть `DATABASE_URL`, `JWT_SECRET` та, за потреби, облікові дані викладача (`ADMIN_USERNAME`, `ADMIN_PASSWORD`).

### 3. Встановлення залежностей та ініціалізація БД

```bash
npm run install:all
npm --prefix server run prisma:generate
npm --prefix server run prisma:push
npm --prefix server run prisma:seed
```

### 4. Запуск у режимі розробки
Запустіть бекенд та фронтенд у двох терміналах:

```bash
npm run dev:server
```

```bash
npm run dev:client
```

- Frontend: `http://localhost:5173` (проксіює `/api` на `http://localhost:4000`)
- Backend API: `http://localhost:4000`

---

## Збірка та запуск у продакшені

Єдина збірка збирає фронтенд (`client/dist`), генерує Prisma Client і компілює сервер (`server/dist`), після чого Express роздає API та статичні файли фронтенду з одного порту:

```bash
npm run build
npm start
```

---

## Деплой на Render (+ Cloudflare R2)

У корені проєкту підготовлено файл `render.yaml` (Blueprint).

1. Підключіть Git-репозиторій у панелі **Render → Blueprints → New Blueprint Instance** (або створіть Web Service + PostgreSQL вручну з командами `npm run build` та `npm start`).
2. Задайте секретну змінну `ADMIN_PASSWORD` у налаштуваннях Web Service.
3. **Зберігання файлів на Render:**
   - На безкоштовному плані Render локальна файлова система ефемерна (перезаписується при новому деплої/перезапуску).
   - Для постійного зберігання `.zip` архівів і файлів рекомендується **Cloudflare R2** (сумісний із S3 API):
     1. Створіть bucket у Cloudflare R2 та API Token (Access Key ID + Secret Access Key).
     2. У змінних середовища Render встановіть:
        - `STORAGE_PROVIDER=s3`
        - `S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
        - `S3_REGION=auto`
        - `S3_BUCKET=<назва-бакету>`
        - `S3_ACCESS_KEY_ID=<ключ>`
        - `S3_SECRET_ACCESS_KEY=<секрет>`
4. Після старту перевірте `/api/health` та увійдіть під логіном `ADMIN_USERNAME` / `ADMIN_PASSWORD`, щоб створити групи й акаунти учнів.
