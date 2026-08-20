# FrameKey

> One property in. Every marketing asset out.

Монорепо из двух приложений и общего пакета:

```
apps/
  frontend/   — React SPA (Vite + React Router), только UI
  backend/    — NestJS REST API, вся бизнес-логика и хранение
packages/
  shared/     — доменные типы, Zod-схемы, математика прогресса генерации
```

## Запуск

```bash
npm install
npm run dev
```

- Фронтенд: http://localhost:5173 (Vite проксирует `/api` и `/uploads` на бэкенд)
- Бэкенд: http://localhost:3001/api (health: `/api/health`)

## Данные

Состояние живёт на бэкенде: `apps/backend/data/db.json` (снапшот) и
`apps/backend/data/uploads/` (загруженные фото). Папка в `.gitignore`;
удалите её или нажмите «Reset prototype data» в интерфейсе, чтобы вернуть
шесть демо-объектов. Слой хранения спрятан за `DbService` — сюда позже
подключается Supabase (Postgres + Storage) без изменения контроллеров.

## Тесты

```bash
npm test        # vitest: unit + supertest e2e по всему API
```

Подробнее об устройстве интерфейса и что в прототипе настоящее, а что
имитация — см. [STRUCTURE.md](STRUCTURE.md).
