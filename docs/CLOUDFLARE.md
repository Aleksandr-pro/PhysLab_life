# PHYSICA Cloudflare backend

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
In Cloudflare Workers Builds, create a Worker project from this repository with:
- Worker name: `physlab-life` (must match `workers/api/wrangler.toml`)
- Root directory: `/`
- Build command: `echo "PHYSICA frontend is deployed separately on Vercel"`
- Deploy command: `npm run cf:migrate:remote && npm run cf:deploy:github`
- Build variable: `PHYSICA_D1_DATABASE_ID` = the UUID of the Cloudflare D1 database (not a secret, but keep it in project settings).

The build process installs root dependencies; the deploy script invokes Wrangler with `workers/api/wrangler.toml` and injects the D1 ID into a temporary config file that it removes afterward (env `PHYSICA_D1_DATABASE_ID`/`D1_DATABASE_ID`/`DB` wins; otherwise the known `lab_plat` UUID is used as fallback — set the env var if the database is ever recreated). The deploy script also uploads the `ADMIN_BOOTSTRAP_SECRET` runtime secret when that env var is present. This project must not use `npm run build` / Next.js auto-migration; Vercel owns the frontend build — set Build command to `echo "frontend is on Vercel"` so Cloudflare does not run the Next.js/OpenNext flow.

Create the D1 database first and copy its database UUID into `PHYSICA_D1_DATABASE_ID` (the deploy script also accepts `D1_DATABASE_ID` or `DB` as fallback names). The current database is named **`lab_plat`** with binding **`DB`**. Wrangler login/Cloudflare Build authorization must allow deploying the Worker and applying D1 migrations. `npm run cf:create-db` remains available for a locally authenticated Wrangler session.

In Vercel, set `PHYSICA_API_ORIGIN` to the Worker URL (for example `https://physlab-life.<account-subdomain>.workers.dev`) for the Production, Preview, and Development environments as appropriate. The `/api/*` rewrite then proxies browser calls to the Worker while the browser stays on the Vercel origin.

Never commit account secrets or teacher tokens. The API currently permits `*` CORS by default; before direct cross-origin API use, set `ALLOWED_ORIGIN` to the exact frontend origin. Add rate limits, teacher-token authorization for teacher actions, abuse controls, retention policy, and authentication before broad public exposure.

## Data model
D1 schema/migration: `workers/api/migrations/0001_initial.sql` — rooms, guest participants, and submitted lab results. Shared live instrument/session state belongs to Durable Object storage, not client-authoritative data. R2 can be added later for uploaded reports/assets; no object storage is needed for the current feature set.
