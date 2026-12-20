# Lab_platform Cloudflare backend

Frontend: Vercel (Next.js). Backend only: a separate Cloudflare Worker (`workers/api`), D1, and Durable Objects. `next.config.mjs` rewrites same-origin `/api/*` requests to `PHYSICA_API_ORIGIN`; configure that environment variable in Vercel to the deployed Worker URL. Do not deploy the Next.js frontend through the Cloudflare Worker project.

## API currently implemented
- `GET /health`
- `POST /rooms` — create room; returns code and teacher token (keep the token private)
- `GET /rooms/:code` — room and participant roster
- `POST /rooms/:code/join` — guest joins with display name; returns resume token
- `GET /ws?code=:code` — WebSocket for live simulation state. Send `{"type":"update","labId":"density","values":{"mass":120}}`; the Durable Object serializes, persists and broadcasts monotonically revisioned state.

## Local development
```sh
npm install
npm run cf:migrate:local
npm run cf:dev
```
Wrangler's local runtime keeps D1 and Durable Object state under its local `.wrangler` directory (ignored by git). Use a second terminal to test the API at `http://localhost:8787`.

## Cloudflare Git deployment (API Worker only)

**Works with Cloudflare's default commands — no dashboard changes required:**

- Build command: `npm run build` (Next.js builds fine and is simply unused; the frontend lives on Vercel)
- Deploy command: `npx wrangler deploy` — reads the **root `wrangler.toml`**: `name = "physlab-life"`, `main = "workers/api/index.ts"`, D1 `lab_plat` binding `DB`, Durable Object `ROOM_HUB`, `keep_vars = true` (so dashboard variables such as `ADMIN_BOOTSTRAP_SECRET` survive deploys), `workers_dev = true`
- Database schema: applied automatically on the first request via `workers/api/schema.ts` (generated from `workers/api/migrations/*.sql`; all statements are idempotent `IF NOT EXISTS`) — no `wrangler d1 migrations apply` step is needed in CI

Optional explicit commands (same result, plus CLI migrations and secret upload):
- Build command: `echo "frontend is on Vercel"`
- Deploy command: `npm run cf:migrate:remote && npm run cf:deploy:github` (injects the D1 UUID into a temp copy of `workers/api/wrangler.toml`; env `PHYSICA_D1_DATABASE_ID`/`D1_DATABASE_ID`/`DB` wins, otherwise the baked `lab_plat` UUID is used; also uploads `ADMIN_BOOTSTRAP_SECRET` when that env var is set)

Requirements: Worker name `physlab-life`, root directory `/`, D1 database **`lab_plat`** with binding **`DB`** (UUID `8c5c49d0-3b39-46d3-a039-394d20d172a1` — baked into the root `wrangler.toml`; update it there if the database is ever recreated). When you add or change files in `workers/api/migrations/`, regenerate `workers/api/schema.ts` the same way (see the comment at the top of that file).

In Vercel, set `PHYSICA_API_ORIGIN` to the Worker URL (for example `https://physlab-life.<account-subdomain>.workers.dev`) for the Production, Preview, and Development environments as appropriate. The `/api/*` rewrite then proxies browser calls to the Worker while the browser stays on the Vercel origin.

Never commit account secrets or teacher tokens. The API currently permits `*` CORS by default; before direct cross-origin API use, set `ALLOWED_ORIGIN` to the exact frontend origin. Add rate limits, teacher-token authorization for teacher actions, abuse controls, retention policy, and authentication before broad public exposure.

## Data model
D1 schema/migrations: `workers/api/migrations/0001_initial.sql`–`0003_invites.sql` — rooms/lab results (0001), platform tables users/classes/sections/works/assignments/submissions/grades (0002), invite codes (0003). `workers/api/schema.ts` embeds the same idempotent DDL for first-request bootstrap in production. Shared live instrument/session state belongs to Durable Object storage, not client-authoritative data. R2 can be added later for uploaded reports/assets; no object storage is needed for the current feature set.
