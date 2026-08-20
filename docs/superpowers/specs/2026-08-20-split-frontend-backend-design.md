# FrameKey: разделение на React SPA + NestJS API

Дата: 2026-08-20. Статус: одобрено пользователем в чате.

## Цель

Разделить прототип (сейчас — Next.js, всё состояние в localStorage) на два
приложения: чистый React-фронтенд и отдельный backend на NestJS. Поведение
прототипа сохраняется 1:1 — генерация остаётся имитацией, но логика и данные
переезжают на сервер. Хранилище проектируется так, чтобы позже подключить
Supabase (Postgres + Storage + Auth) заменой одного слоя.

## Структура репозитория

```
v0001/
  apps/
    web/        — React SPA: Vite + React Router 7 + существующие экраны
    api/        — NestJS 11: REST API + раздача загруженных файлов
  packages/
    shared/     — домен: types.ts, Zod-схемы, stages.ts (математика прогресса)
```

npm workspaces; `npm run dev` в корне поднимает оба (web: 5173, api: 3001).
Vite проксирует `/api` и `/uploads` на 3001 — CORS не нужен.

## packages/shared

- `types.ts` — весь домен (Project, Photo, CopyAsset, SocialAsset,
  BrochureDoc, ExportJob, GenerationJob, BrandKit + лейблы).
- Zod-схемы визарда нового проекта.
- `stages.ts` — прогресс генерации как функция от `startedAt`. Фронт считает
  прогресс локально той же формулой, что и сервер: прогресс-бар живёт без
  поллинга каждую секунду.

## Backend (NestJS)

Логика из `src/lib/store/index.ts` и `src/lib/generation/compose.ts`
переезжает в сервисы почти как есть.

Модули и эндпоинты (все под `/api`):

- **projects** — `GET/POST /projects`, `GET/PATCH/DELETE /projects/:id`,
  archive через PATCH статуса.
- **photos** — `POST /projects/:id/photos` (multipart → `data/uploads/`),
  `PATCH /photos/:id` (категория / обложка / поворот), `DELETE /photos/:id`,
  `POST /photos/:id/edits` (применить правку), `DELETE /photos/:id/edits`
  (revert). Оригинал никогда не перезаписывается.
- **generation** — `POST /projects/:id/generation` (старт). Reconcile
  завершённых прогонов — на сервере: при каждом чтении проекта + фоновый
  таймер. Свойство «ушёл и вернулся — прогресс честный» сохраняется и теперь
  работает между браузерами.
- **copy** — выбор варианта, правка текста с историей (10 ревизий), restore,
  regenerate.
- **social** — reorder / remove / update слайдов карусели, retry (retry
  проходит только если причина падения устранена — фото стало больше 1080px).
- **brochure** — toggle страниц, смена шаблона.
- **exports** — `POST /projects/:id/exports`.
- **brand** — `GET/PATCH /brand-kit`.
- **demo** — `POST /demo/reset` (пересев демо-данных).

## Хранение

`StorageService` за интерфейсом-репозиторием:

- сейчас: состояние в памяти + снапшот в `data/db.json` (запись с debounce);
  фото — файлы в `data/uploads/`, раздаются статикой.
- потом: реализация репозитория на Supabase Postgres, файлы — Supabase
  Storage. Контроллеры и сервисы не меняются.

Фото перестают быть data-URL в состоянии и становятся URL (`/uploads/…`).
Демо-фото сида остаются статикой фронтенда.

## Frontend

- Vite + React Router 7. Страницы `src/app/(app)/...` переезжают 1:1:
  `/projects`, `/projects/new`, `/projects/:id/(photos|copy|social|brochure|exports)`,
  `/templates`, `/exports`, `/brand-kit`, `/settings`, `/login`,
  `/kitchen-sink`.
- Zustand остаётся, но вместо `persist` — API-клиент: при старте store
  гидрируется с сервера, каждый экшен зовёт эндпоинт и применяет ответ.
  Сигнатуры хуков `useFrameKey` сохраняются — компоненты переезд не замечают.
- localStorage больше не источник правды. Мок-логин остаётся до Supabase Auth.
- next/link, next/navigation, next/image заменяются на аналоги React Router /
  обычный `<img>`.

## Проверка

- Smoke по API (curl): создать проект → загрузить фото → запустить
  генерацию → дождаться `ready`.
- Юнит-тесты на перенесённые `compose` / `stages`.
- Ручной прогон основного сценария в браузере. Существующее поведение —
  эталон.

## Вне рамок

Реальная генерация (ИИ), Supabase, реальный auth, деплой.
