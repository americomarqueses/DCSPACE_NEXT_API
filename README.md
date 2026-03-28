# DC Space API (`DCSPACE_NEXT_API`)

Next.js App Router **backend** for DC Space: **MongoDB** via Prisma, **JWT** auth, CORS for the web app.

## Run locally

1. Copy `.env.example` to `.env` and set:
   - `DATABASE_URL` — MongoDB connection string
   - `JWT_SECRET` — long random string (must match verification)
   - `FRONTEND_ORIGIN` — e.g. `http://localhost:3000` (comma-separated for multiple origins)

2. Push schema to MongoDB (development):

   ```bash
   npx prisma db push
   ```

3. Start API (default port **3001**):

   ```bash
   npm install
   npm run dev
   ```

4. Build:

   ```bash
   npm run build && npm start
   ```

## Development-only: login hints

`GET /api/dev/login-hints` returns non-sensitive fields (`email`, `first_name`, `last_name`, `role_code`) for up to 50 active users, plus optional `password_hint` from [`DEV_LOGIN_PASSWORD_HINT`](.env.example) (local dev only; plaintext passwords are never read from the database). It responds with **403** when `NODE_ENV !== 'development'` (so it works with `next dev` but not with `next start` after `next build`). Never exposes password hashes. The web app can show a UI for this when `NEXT_PUBLIC_SHOW_LOGIN_HINTS=true`; see [DCSPACE_NEXT_WEB/.env.example](../DCSPACE_NEXT_WEB/.env.example).

## Endpoints (summary)

- `POST /api/auth/login`, `POST /api/auth/register` — public
- `GET /api/dashboard`, `GET /api/events`, `GET /api/events/[event_id]`, `GET /api/events/bookmarks`, `GET /api/attendance`, `GET /api/certificates` — require `Authorization: Bearer <JWT>`
- `POST /api/organize`, `POST/DELETE /api/events/bookmarks` — require JWT (see route handlers for rules)
- `GET /api/admin/dashboard`, `GET /api/admin/notifications`, `GET|POST /api/admin/users`, `PATCH|DELETE /api/admin/users/[id]` — require JWT with `role_code: admin`
- `GET /api/dev/login-hints` — **development only** (`next dev`); public; lists user emails for local QA (see above)

See [DCSPACE_NEXT_WEB/README-ADMIN.md](../DCSPACE_NEXT_WEB/README-ADMIN.md) for admin response shapes (URLs are on this server, not the Next.js web app).

## Prisma schema

[`prisma/schema.prisma`](prisma/schema.prisma) — extended from `dc-space/back-end` with optional `user.school_id` and `incident_report` for admin notifications.
