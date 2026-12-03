# PHYSICA Cloudflare backend

Backend target: Cloudflare Workers (HTTP API), D1 (SQLite database) and Durable Objects (one authoritative WebSocket room actor per room). The Next.js frontend remains independently deployable; its browser should call the API via a configured `NEXT_PUBLIC_API_URL` (same-origin proxy can be configured at deployment).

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

## Cloudflare Git deployment
For the Cloudflare dashboard's Git-connected Workers build, keep the Worker name in the project settings identical to `package.json` `name` (`physlab-life`). The generated OpenNext self-reference service binding uses the package name; a mismatch can fail deployment with error 10143 (`WORKER_SELF_REFERENCE` points at a non-existent Worker), even when `npm run build` succeeds. The current repo package name is aligned to `physlab-life`.

For Next.js deploys use Cloudflare's OpenNext setup (or the dashboard's guided Next.js migration) rather than treating `.next` as static assets. If the UI asks for a deploy command, use the OpenNext deploy command it generates; don't manually run generic `wrangler deploy` against an unbuilt Next output. Keep the Git integration targeting `main` so merged commits trigger production builds.

## One-time Cloudflare setup and deployment
Requires the account owner to authenticate Wrangler in a trusted terminal (`npx wrangler login`) and select the intended Cloudflare account. Then:
```sh
npm run cf:create-db
```
Copy the returned database ID to `database_id` in `workers/api/wrangler.toml`, then:
```sh
npm run cf:migrate:remote
npm run cf:deploy
```
Never commit account secrets or teacher tokens. The API currently sets permissive CORS for integration; before a public production launch set `ALLOWED_ORIGIN` to the exact frontend origin and enforce it in middleware. Add rate limits, teacher-token authorization for teacher actions, abuse controls, retention policy, and authentication before broad public exposure.

## Data model
D1 schema/migration: `workers/api/migrations/0001_initial.sql` — rooms, guest participants, and submitted lab results. Shared live instrument/session state belongs to Durable Object storage, not client-authoritative data. R2 can be added later for uploaded reports/assets; no object storage is needed for the current feature set.
