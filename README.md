# TutorDesk

An end-to-end tutoring-platform web app, built as a proof project for a
Software Engineering Intern role on a TypeScript + Next.js + PostgreSQL
platform. It mirrors what that kind of platform needs day to day:

- **TypeScript + React (Next.js App Router)** — pages for learners, tutors
  and staff, plus JSON API routes.
- **PostgreSQL data modelling and queries** — schema in `db/schema.sql`,
  a parameterised-query store implementation, and an in-memory store with
  the same interface so the demo runs anywhere with zero config.
- **Web security** — scrypt password hashing, HMAC-signed HttpOnly session
  cookies, three roles (learner / tutor / admin) with a permission matrix
  checked on **every** API route, input validation, and responses that
  never include password hashes or other account internals.
- **Features from design to release** — tutor profiles with search/filter,
  session booking with double-booking conflict checks (tutor *and*
  learner), learner dashboard, tutor schedule view, admin panel for
  user/session management.
- **Automated tests** — a vitest suite covering auth, permissions,
  booking conflicts, the data layer, the PostgreSQL SQL (fake pool), and
  the API routes end to end.

All seed data is **100% fictional** — invented names, no real people or
companies, no scraping. There are no real users and no traction; this is
a proof project, not a launched product.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Demo accounts (fictional, seeded):

| Role    | Email                       | Password          |
| ------- | --------------------------- | ----------------- |
| Learner | rohan@tutordesk.example     | learner-demo-pass |
| Tutor   | meera@tutordesk.example     | tutor-demo-pass   |
| Admin   | admin@tutordesk.example     | admin-demo-pass   |

Other seeded accounts: tutors `arjun@` / `sana@tutordesk.example`
(same tutor password), learner `isha@tutordesk.example` (same learner
password). New learners can also self-register via
`POST /api/auth/register` — registration always creates a **learner**;
tutor/admin accounts are staff-created, so a public endpoint can never
mint a privileged role.

## PostgreSQL mode

By default TutorDesk uses an in-memory store (seeded on boot). Set
`DATABASE_URL` and it switches to PostgreSQL — same `Store` interface,
no route changes:

```bash
cp .env.example .env.local   # fill in DATABASE_URL and SESSION_SECRET
psql "$DATABASE_URL" -f db/schema.sql
npm run build && npm run start
```

`Dockerfile` and `docker-compose.yml` (app + PostgreSQL 16) are included
for a production-like local run: `docker compose up --build`, then apply
`db/schema.sql` once (command in the compose file).

## Architecture

```
src/lib/
  types.ts          User / TutorProfile / Booking + PublicUser (hash-free)
  password.ts       scrypt hashing + constant-time verify
  session.ts        HMAC-signed session tokens, cookie helpers
  permissions.ts    role -> action matrix (single source of truth)
  validation.ts     input validation, half-open overlap check
  seed.ts           fictional demo data
  store.ts          Store interface + InMemoryStore + getStore()
  postgres-store.ts PostgreSQL Store (parameterised queries only)
  service.ts        business logic: login, register, book, cancel
  http.ts           requirePermission() guard used by every route
src/app/
  page.tsx  login/  tutors/  dashboard/  schedule/  admin/
  api/auth/{login,logout,me,register}  api/tutors  api/bookings
  api/admin/{users,sessions}
db/schema.sql       users / tutor_profiles / bookings + indexes
tests/              vitest suite (see below)
```

Security decisions worth noting:

- Every API route starts with `requirePermission(req, action)`; the role
  is re-read from the store, so a deactivated account cannot ride an old
  token.
- Login returns the same error for unknown email and wrong password.
- Cancelling someone else's booking returns 404, not 403 — the API does
  not confirm the booking exists.
- Tutor listings expose profile + display name only (no emails, no
  account internals); admin user lists are hash-free `PublicUser`s.
- All PostgreSQL queries are parameterised (`$1, $2, ...`); user input
  is never interpolated into SQL text. Conflict detection is a half-open
  overlap in SQL (`starts_at < $3 AND $2 < ends_at`), matching the
  in-memory implementation, so back-to-back sessions are allowed.

## Tests

```bash
npm test           # vitest run
npm run build      # production build (Next.js)
```

**59/59 tests passing** across 6 files:

| File                        | Tests | Covers |
| --------------------------- | ----- | ------ |
| `tests/auth.test.ts`        | 12 | scrypt hashing, signed sessions, tamper/expiry rejection, cookie flags |
| `tests/permissions.test.ts` | 6  | learner/tutor/admin allowed + denied actions |
| `tests/booking.test.ts`     | 15 | input validation, overlap rules, booking conflicts (tutor + learner), cancel/rebook, no existence leak |
| `tests/store.test.ts`       | 9  | seed shape, tutor search filters, deactivation, login/register rules |
| `tests/postgres-store.test.ts` | 7 | SQL shape + parameterisation + row mapping via a fake pool |
| `tests/api.test.ts`         | 10 | route handlers end to end: auth, per-role 401/403s, booking flow, admin deactivation |

Production build verified (`next build`, 17 routes) and a live HTTP
smoke test against the production server passed 14/14 checks (all six
pages 200; unauthenticated 401; learner login + cookie; tutor search;
booking create 201; overlap 409; learner→admin 403; admin user list
hash-free).

## Honest limits

- **PostgreSQL path is not live-tested.** There is no PostgreSQL server
  in the build environment, so `PostgresStore` is code-reviewed and
  covered by fake-pool unit tests (SQL shape, parameterisation, row
  mapping) — not exercised against a real database. The in-memory store
  is the fully tested path.
- **Docker files are written, not executed** (no Docker in the build
  environment).
- Sessions are stateless signed tokens (7-day expiry); there is no
  server-side session revocation list. Deactivation still takes effect
  immediately because the user record is re-read on every request.
- `SESSION_SECRET` falls back to a clearly-labelled dev value so the
  demo runs with zero config; production must set a real secret.
- Demo passwords are documented above on purpose — the accounts are
  fictional and exist only to explore the demo.
- No payments, no video calls, no email sending, no real users, no
  traction or revenue claims. Ratings in seed data are fictional.
