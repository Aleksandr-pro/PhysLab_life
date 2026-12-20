# Lab_platform — PhysLab_life

Интерактивная цифровая образовательная платформа (физика → химия → биология → география)
для 5–11 классов: теория, виртуальные лаборатории с 3D-сценами, практические задания,
живые занятия по QR-коду, группы и аналитика.

## Быстрый старт
```bash
npm install
npm run dev
```
Открыть http://localhost:3000

## Разделы сайта
- `/` — лендинг Lab_platform
- `/student` — пространство ученика (главная, прогресс, быстрый доступ)
- `/teacher` — панель учителя (комнаты, классы, результаты)
- `/lab` — каталог лабораторий · `/lab/density` — лаборатория №3 «Плотность вещества» (интерактивная)
- `/learn` — обучение 5–11 классов + справочник формул
- `/rooms` — создание занятия, QR-код, автораспределение групп, подключение ученика
- `/results` — отчёты, оценки, аналитика процесса
- `/profile`, `/admin` — профиль и администрирование

## Технологии
Frontend: Next.js 15 + React 19 + TypeScript + Tailwind CSS 4, развёртывается на Vercel. API backend: отдельный Cloudflare Worker, D1 и Durable Objects (WebSocket-состояние комнат). См. `docs/CLOUDFLARE.md`.

## Школьная платформа (этап 0)
План основы — роли, модель данных, API, деплой: **`docs/FOUNDATION.md`**.
Схема БД: `workers/api/migrations/0002_platform.sql` (users/classes/sections/works/assignments/submissions/grades/sessions).
API: `workers/api/platform.ts` (регистрация учителя, вход, классы, массовое создание учеников с автологинами/паролями из ФИО — `shared/credentials.ts`).
AI-скиллы агента (дизайн + 3D): `skills/README.md`.

## Локальный API
Требуются два терминала:
```bash
npm run cf:migrate:local
npm run cf:dev       # API на :8787
```
```bash
npm run dev          # сайт на :3000, /api/* проксируется к Worker
```
API-разработка и настройка Cloudflare deployment: `docs/CLOUDFLARE.md`.
