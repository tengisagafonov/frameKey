# FrameKey — правила для агентов

Монорепо (npm workspaces): `apps/frontend` — React SPA на Vite + React Router
(только UI, никакой бизнес-логики), `apps/backend` — NestJS REST API (вся
логика и хранение), `packages/shared` — доменные типы и общий код.

- Бизнес-логика живёт только в `apps/backend`; фронтенд ходит в API через
  тонкий клиент (`apps/frontend/src/lib/api.ts`) и Zustand-стор.
- Общие типы меняются в `packages/shared` и нигде больше; после правок пакет
  пересобирается (`npm run build -w @framekey/shared`).
- Состояние бэкенда — `apps/backend/data/` (в .gitignore). Слой хранения за
  `DbService`; планируемая замена — Supabase.
- Запуск: `npm run dev` в корне (frontend 5173, backend 3001). Тесты:
  `npm test` (vitest + supertest в apps/backend).
