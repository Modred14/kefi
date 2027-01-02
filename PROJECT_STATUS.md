# Kefi: Project Status

Last updated: 2027-01-02
Phase 3 base commit: 7fee67b (Phase 2 as pushed)

## Completed phases
- Phase 0: feasibility and architecture
- Phase 1: notification proof of concept. Tested with faked external services. **Device verification still pending.**
- Phase 2: foundation and authentication. Tested with a faked Google. **Real Google sign-in not yet confirmed.**
- Phase 3: home dashboard. Tested locally. **Not yet checked on a real deployment or iPhone.**

## Current phase
- Waiting for CONTINUE before Phase 4 (routine management).

## Pending tasks
- Google OAuth setup (AUTH.md), migration 0001, deployment
- Phase 1 device checklist (NOTIFICATIONS.md) and choice of primary channel
- Phases 4 to 13

## Known issues and risks
- Not tested against real Google, Neon, Apple, Telegram or QStash, or on an iPhone or watch.
- Google sign-in inside the installed iOS web app is unverified.
- Routine, Habits and Insights are placeholders until their phases.
- The default routine and habits cannot be edited yet (Phases 4 and 5).
- Default targets chosen for you: water 8 glasses, skincare 2 times.
- Home does not work offline (Phase 12).
- 4 moderate `npm audit` findings via drizzle-kit (development only).
- Auth.js v5 is beta and maintenance-only.
- The repository is public.

## Test results (2027-01-02)
| Check | Result |
|---|---|
| `npm run lint` | Passed |
| `npm test` | 42 of 42 passed (PGlite) |
| Production build | Passed, with the Google Font import removed (sandbox blocks the download) |
| End to end in Chrome; Google, Apple, Telegram, QStash faked | Passed |
| Real providers, iPhone, watch | Not tested |

## Architectural decisions
- Postgres is the source of truth; schedulers only wake the app.
- One delayed QStash message per due time, plus a 30-minute cron-job.org sweep.
- Atomic claim with `FOR UPDATE SKIP LOCKED`, leases and unique dedupe keys.
- Reminder expiry is 35 minutes after due.
- Push subscription keys are encrypted (AES-256-GCM); Telegram link tokens are stored hashed.
- UTC storage; routine dates computed in the user's timezone; day rolls over at 03:00.
- `next-auth@5.0.0-beta.32`, pinned. JWT cookie sessions, no database adapter.
- The allow list is checked at sign-in and again on every request.
- `proxy.js` redirects early; every private page and API route checks for itself.
- Every user-owned query filters by user id; child rows use composite (id, user_id) foreign keys.
- Migrations run in a single transaction.
- `notification_schedules` is used from Phase 6. Focus and client contact tables arrive with their phases.
- Habits and routine activities are archived, not deleted. Money is integer kobo.
- The default routine and habits are seeded on first visit to Home with fixed per-user ids, so it happens once. Pulled forward from Phases 4 and 5.
- A habit counts by `min(done / target, 1)`; the day's ring is the average.
- Streak: consecutive routine days with at least half of the scheduled habits met. An unfinished today does not break it. Past targets are not yet versioned (Phase 5).
- Writes from the dashboard carry the routine date; a stale date is refused (409).
