# PHYSICA production backend — Cloudflare

## Architecture and ownership
- **Vercel** serves the Next.js web application. Cloudflare does not build or host the frontend.
- **Cloudflare Worker `physica-api`** is the sole HTTP API and WebSocket gateway.
- **D1** stores platform accounts, expiring account sessions, rooms, guest participants, hashed credentials, one-time WebSocket tickets, lab submissions, and an audit trail.
- **Durable Object `RoomHub`** is the room's serialized live-state authority; it stores the current revision and broadcasts accepted updates over WebSocket.
- **Cloudflare Rate Limiting** bindings limit room creation and joins; a scheduled Worker task expires rooms, tickets, and old data.
- Same-origin browser requests to Vercel `/api/*` are proxied server-side to `PHYSICA_API_ORIGIN`. Set that Vercel variable to the deployed Worker URL.

## Product workflow: classes and assignments
The product flow is class-based, not group-room based. A teacher creates a class, adds learners, assigns a practice or laboratory activity, and opens that assignment to see every enrolled learner split into submitted and pending. The teacher can inspect each submitted report, leave feedback, and grade from 0 to 10. Learners use a personal class code and see their assigned work and scores. Legacy `/rooms/*` and `/ws` endpoints now return HTTP 410 and are no longer part of the product.

## API contract
All JSON endpoints return `Cache-Control: no-store`, a request ID, and bounded/error-safe responses.

- `GET /health` — liveness.
- `GET /health/ready` — checks D1.
- `POST /auth/bootstrap` — one-time initial administrator setup, protected by the Cloudflare `ADMIN_SETUP_SECRET`.
- `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` — teacher/admin password session; the API issues an HttpOnly, SameSite=Lax cookie.
- `POST /admin/teachers`, `GET /admin/teachers` — administrator-only account creation and directory.
- `POST /admin/teachers/:id/reset-password|disable|enable` — reset issues a one-time password and revokes existing sessions; disable revokes sessions, closes the teacher's active rooms, and invalidates room teacher keys.
- `GET /teacher/dashboard` — account-scoped room list and aggregate counts from D1.
- `GET,POST /teacher/classes` — list a teacher's classes and create a class.
- `POST /teacher/classes/:id/students` — add a roster entry; owner account is required. Roster entries receive a one-time class code; a participant is linked only when name and code match. `POST /teacher/classes/:id/students/:studentId/rotate-code` replaces a lost code and immediately invalidates the previous one. Plain name matching is never treated as verified identity; guest access remains room-scoped.
- `POST /teacher/classes`, `GET /teacher/classes` — teacher-owned classes and rosters.
- `POST /teacher/classes/:id/assignments`, `GET /teacher/classes/:id/assignments` — assign and list class work.
- `GET /teacher/assignments/:id` — roster with submitted/pending state and each report.
- `POST /teacher/assignments/:id/submissions/:submissionId/grade` — teacher grades 0–10 and leaves feedback.
- `POST /teacher/assignments/:id/close|reopen` — stop or resume submissions.
- `GET /student/assignments`, `POST /student/assignments/:id/submission` — learner uses personal class code to read assigned work and submit/update their report.
- Legacy `/rooms/*` and `/ws` routes return HTTP 410 and are retired.

## Platform accounts
Migration `0004_accounts.sql` adds platform administrators and teacher identities with expiring server-side sessions. Passwords are stored as per-account salted PBKDF2-HMAC-SHA256 hashes (210,000 iterations); plaintext passwords are not stored. Teacher self-registration is disabled. Administrators issue a temporary password; the teacher must change it on first login before accessing the dashboard or creating rooms. Password changes revoke other account sessions.

Before first setup, create a high-entropy `ADMIN_SETUP_SECRET` as a Cloudflare Worker secret (never commit it). After deploying the Worker and migration, open `/setup` once to create the initial administrator; bootstrap is rejected after the first admin exists. Sign in at `/login`; the administrator can create teacher accounts at `/admin`. Remove/rotate the setup secret after bootstrap. The API enforces rotation on first teacher login; use a unique temporary password and communicate it privately.

## Security baseline
- Teacher and student bearer tokens are 256-bit random values; D1 stores only SHA-256 hashes. Prototype plaintext room credentials are revoked and scrubbed by migration 0002.
- WebSocket tickets are short-lived, stored hashed, and atomically single-use. WebSocket authorization is not based on a guessable room code.
- Private student roster and results require the teacher credential. Students cannot read analytics.
- Strict allowed-origin list, request-size bounds, input validation, parameterized SQL, no-store responses, API request IDs, throttles, and scheduled retention are enabled.
- Room capacity is reserved atomically in D1 (maximum 100). Live state is revisioned and size-limited in Durable Object storage.
- Closed room records/results are retained for 90 days, then removed by the scheduled cleanup. Active rooms expire after eight hours.
- For production, update `ALLOWED_ORIGINS` to include only the actual public Vercel origins; keep the preview aliases only if needed. Never put API tokens, student tokens, or teacher tokens in logs or source control.
- Teacher account password login, mandatory first-login password rotation, admin-created accounts, teacher-owned classes and roster join codes are present; external SSO/recovery, school tenancy, parent consent, and formal educational-record policy remain open before production student rollout.

## Local development and verification
For local account testing, put a random `ADMIN_SETUP_SECRET` (at least 24 characters) in the ignored `workers/api/.dev.vars` file. `tests/worker-smoke.mjs` needs the same value in `PHYSICA_TEST_ADMIN_SETUP_SECRET`. Do not reuse the production secret.

Run two terminals:
```sh
npm run cf:migrate:local
npm run cf:dev       # Worker API on :8787
```
```sh
npm run dev          # Next/Vercel-like frontend on :3000; /api/* proxies to :8787
```
Checks:
```sh
npm run cf:typecheck
npm run cf:test      # requires local Worker on :8787
npx wrangler deploy --config workers/api/wrangler.toml --dry-run
npm run build        # Next.js frontend
```
Wrangler local D1 and Durable Object state is under its ignored `.wrangler` directory.

## Cloudflare Git Builds — API Worker only
The frontend is deployed on Vercel. The repository root `wrangler.jsonc` is deliberately configured so a generic `npx wrangler deploy` deploys only the `physica-api` Worker entrypoint and D1 binding, rather than attempting to deploy the Next.js app. The separate `workers/api/wrangler.toml` remains the source for local API development and the migration helper. The Cloudflare Git Build deploy command should ideally run `npm run cf:migrate:remote && npx wrangler deploy`; if the build integration cannot be edited, its generic `npx wrangler deploy` now resolves the committed root config and targets `physica-api`.

Create the D1 database as `phys_db` in Cloudflare first. The Worker binding variable is `DB` (do not name the binding `phys_db`); it points to the D1 database `phys_db`. Set `PHYSICA_D1_DATABASE_ID` in the Cloudflare Build environment for remote migrations. Cloudflare's Git Build integration must have permissions for Workers, D1 migrations, Durable Objects, Rate Limiting bindings, and Cron Triggers.

Set Vercel's `PHYSICA_API_ORIGIN` to the deployed Worker URL (for example `https://physica-api.<account-subdomain>.workers.dev`) in the environments that should connect to it. Keep Vercel's frontend build as `npm run build`.

## Migrations and data model
Apply migrations in order through `npm run cf:migrate:remote` during deploy:
- `0001_initial.sql`: rooms, participants, lab results.
- `0002_sessions_and_retention.sql`: hashed credentials, guest session status, one-use WebSocket tickets, room audit events, expiry/close timestamps; invalidates legacy plaintext credentials.
- `0003_room_capacity.sql`: atomic participant capacity counter.
- `0004_accounts.sql`: admin/teacher accounts and expiring login sessions.
- `0005_room_ownership.sql`: links created rooms to the teacher account for scoped dashboards.
- `0006_password_rotation.sql`: requires admin-issued temporary passwords to be changed at first login.
- `0007_classes_roster.sql`: teacher-owned classes and rosters; rooms can link to a class.
- `0008_roster_join_codes.sql`: hashed personal codes for learner access.
- `0009_assignments_submissions.sql`: class assignments, learner submissions, teacher feedback and grade constrained to 0–10.

The Worker is ready for controlled pilot testing after the remote D1 ID, allowed Vercel origins, and Cloudflare Build permissions are set. Before opening to real schools, complete account auth/SSO, join abuse controls, privacy policy/retention approval, backup/restore drills, alerting, and load tests.
