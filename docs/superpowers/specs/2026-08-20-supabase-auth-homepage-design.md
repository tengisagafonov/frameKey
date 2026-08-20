# FrameKey: лендинг + реальная аутентификация через Supabase

Дата: 2026-08-20
Статус: утверждён вариант A (supabase-js на фронте + проверка JWT в NestJS)

## Цель

1. Публичный маркетинговый лендинг на `/`.
2. Реально работающие регистрация (`/register`) и вход (`/login`) через Supabase Auth (email + пароль).
3. Роуты приложения доступны только залогиненным; NestJS API отклоняет запросы без валидного Supabase JWT.

## Не входит в задачу (следующие этапы)

- Миграция данных из `data/db.json` в Supabase Postgres; данные остаются общими, не пер-юзер.
- OAuth-провайдеры (Google и т.п.) — кнопка «Sign in with Google» убирается с логина до тех пор.
- Подтверждение email, восстановление пароля, смена пароля/email в Settings.
- Защита статики `/uploads/*` (отдаётся как сейчас, без токена).

## Архитектура

Фронтенд общается с Supabase Auth напрямую через `@supabase/supabase-js`
(регистрация, вход, хранение и refresh сессии — SDK, сессия в localStorage).
К нашему API фронт добавляет заголовок `Authorization: Bearer <access_token>`.
NestJS проверяет подпись JWT локально по JWKS Supabase (библиотека `jose`,
`createRemoteJWKSet` — ключи кэшируются, сетевого запроса на каждый вызов нет).

```
браузер ──(email/пароль, signUp/signIn)──▶ Supabase Auth
браузер ──(fetch /api/* + Bearer JWT)──▶ NestJS ──(проверка по JWKS)──▶ ответ
```

## Supabase-проект

- Создаётся новый облачный проект через Supabase MCP (одна авторизация в браузере).
- Провайдер: только email/password. Подтверждение email **отключено** — после
  `signUp` пользователь сразу залогинен и попадает в `/projects`.
- В JWT используется стандартный `sub` (user id) — никаких решений на основе
  `user_metadata`. Имя пользователя пишем в `user_metadata.full_name` только
  для отображения в UI.

### Конфигурация

| Переменная | Где | Значение |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `apps/frontend/.env.local` | URL проекта |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `apps/frontend/.env.local` | publishable (не legacy anon) key |
| `SUPABASE_URL` | `apps/backend/.env` | тот же URL — из него строится JWKS URL и `issuer` |

`.env.local` / `.env` добавляются в `.gitignore`; в репозиторий кладём
`.env.example` с именами переменных. `service_role`/secret key нигде не
используется и не сохраняется.

## Frontend

Новые зависимости: `@supabase/supabase-js` (версия пиновая, lockfile коммитим).

### Новые/изменённые файлы

- `src/lib/supabase.ts` — единственный экземпляр клиента
  (`createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY)`).
- `src/lib/auth.tsx` — `AuthProvider` + `useAuth()`: держит
  `{ session, loading }` через `supabase.auth.getSession()` и
  `onAuthStateChange`. До первого ответа `getSession()` рендерится
  нейтральный пустой экран, чтобы не мигать редиректом.
- `src/routes/home.tsx` — лендинг (см. ниже).
- `src/routes/login.tsx` — переработка: email + пароль,
  `signInWithPassword`; ошибка (неверные данные, сеть) показывается под
  формой; кнопка блокируется на время запроса. Убраны кнопка Google и
  плашка «prototype». Ссылка «Create account» → `/register`.
- `src/routes/register.tsx` — имя (опционально), email, пароль
  (мин. 8 символов, валидация zod + react-hook-form, как в остальных
  формах проекта); `signUp` с `options.data.full_name`; успех → `/projects`.
  Ссылка «Already have an account? Sign in» → `/login`.
- `src/main.tsx` — новая структура роутера:
  - `/` → `HomePage` (публичный; залогиненного не редиректим — на лендинге
    CTA меняется на «Open app»);
  - `/login`, `/register` → обёртка `GuestOnly`: если сессия есть —
    `Navigate to="/projects"`;
  - всё под `AppLayout` → обёртка `RequireAuth`: нет сессии —
    `Navigate to="/login"`.
- `src/lib/api.ts` — `parse`/`apiGet`/`apiSend`/`apiUpload` добавляют
  `Authorization: Bearer <token>` из `supabase.auth.getSession()`
  (SDK сам делает refresh). На ответ 401 — `supabase.auth.signOut()` и
  редирект на `/login`.
- `src/components/framekey/app-sidebar.tsx` — внизу сайдбара блок
  пользователя: email + кнопка «Sign out» (`signOut` → `/login`).

### Лендинг `/`

Один экран-«статья» в существующей дизайн-системе (токены `fk-*`, `ink`,
`hairline`, компоненты `Button`/`Logo`), без сторонних иллюстраций:

1. Шапка: `Logo`, справа «Sign in» (ghost) и «Get started» (primary).
   Если сессия есть — вместо них одна кнопка «Open app» → `/projects`.
2. Hero: заголовок («Turn every property into a complete marketing
   campaign»), подзаголовок, CTA «Get started» → `/register`.
3. Секция «как это работает»: четыре шага — Photos → Copy → Social →
   Brochure, короткие описания, иконки lucide.
4. Футер: логотип, год.

Редирект `/ → /projects` из роутера удаляется.

## Backend

Новая зависимость: `jose` (пиновая версия).

- `src/auth/auth.guard.ts` — глобальный guard (`APP_GUARD` в
  `AppModule`): извлекает Bearer-токен, проверяет через `jwtVerify` +
  `createRemoteJWKSet(new URL(`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`))`
  с проверкой `issuer = ${SUPABASE_URL}/auth/v1`. Невалидный/просроченный/
  отсутствующий токен → 401. Успех → кладёт `{ userId, email }` в
  `request.user` (пока никем не используется — задел под пер-юзер данные).
- `src/auth/auth.module.ts` — модуль, экспортирует guard.
- JWKS-сет создаётся один раз на процесс (кэш ключей внутри `jose`).
- Декоратора `@Public()` не вводим: публичных эндпоинтов в API нет,
  включая `/api/demo/*`. Статика `/uploads/*` guard'ом не затрагивается
  (это не контроллер).
- Если `SUPABASE_URL` не задан, приложение падает при старте с понятной
  ошибкой (fail fast, а не тихо-открытый API).

## Обработка ошибок

- Фронт: ошибки Supabase (`invalid_credentials`, `user_already_exists`,
  weak password, сеть) показываются человекочитаемым текстом под формой;
  тексты — по `error.code`, с fallback на `error.message`.
- Бэк: 401 с `{ message: "Unauthorized" }`; существующий `parse()` на
  фронте это уже отображает, плюс ловит 401 для принудительного logout.

## Тестирование (vitest, как в backend)

- `auth.guard.spec.ts`: валидный токен пропускает и заполняет
  `request.user`; просроченный, с неверной подписью и отсутствующий →
  401. Подпись — локальная пара ключей + замоканный JWKS (без сети).
- Существующие backend-тесты: контроллерные/e2e тесты дополняются либо
  тестовым override guard'а, либо валидным локально подписанным токеном —
  и один тест на «запрос без токена → 401».
- Ручная проверка: регистрация нового пользователя → попадание в
  `/projects`; logout → редирект; прямой `curl /api/state` без токена → 401.

## Порядок работ

1. Создать Supabase-проект (MCP), включить email-провайдер, отключить
   подтверждение email, записать env-файлы + `.env.example`.
2. Backend: guard + тесты (API закрывается первым, фронт ещё шлёт
   токен — краткий разрыв допустим в dev).
3. Frontend: supabase client, AuthProvider, api.ts с токеном.
4. Страницы `/login`, `/register`, guards роутера, sign out в сайдбаре.
5. Лендинг `/`.
6. Ручная сквозная проверка.
