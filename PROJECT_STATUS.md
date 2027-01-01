# Kefi: Project Status

Last updated: 2027-01-01
Phase 1 base commit: d0fad06

## Completed phases
- Phase 0: feasibility and architecture
- Phase 1: notification proof of concept. Code complete and tested with faked external services. **Device verification pending.**

## Current phase
- Phase 1, waiting for your iPhone, Telegram and watch results.

## Pending tasks
- Account setup, migration and deployment (NOTIFICATIONS.md)
- Fill in the device checklist and choose the primary channel
- Phases 2 to 13

## Known issues and risks
- Not tested against real Neon, Apple, Telegram or QStash.
- Watch mirroring and vibration are unverified.
- The test screen is locked by `SETUP_SECRET` only, until Phase 2.
- One database for local and production until Phase 2.
- The migration runner is not transactional. If the first migration fails part way, reset the empty Neon branch and rerun.
- 4 moderate `npm audit` findings via drizzle-kit (development only).
- Auth.js v5 (Phase 2) is beta and maintenance-only.
- The repository is public.

## Test results (2027-01-01)
| Check | Result |
|---|---|
| `npm run lint` | Passed |
| `npm test` | 24 of 24 passed (PGlite) |
| `npm ci` and production build | Passed, with the Google Font import removed (sandbox blocks the download) |
| End to end: Chrome, real PostgreSQL 16, Neon driver; Apple, Telegram, QStash faked | Passed, 19 checks |
| 8 simultaneous scheduler calls | One send |
| iPhone, real providers, watch | Not tested |

## Architectural decisions
- Postgres is the source of truth; schedulers only wake the app.
- One delayed QStash message per due time, plus a 30-minute cron-job.org sweep.
- Atomic claim with `FOR UPDATE SKIP LOCKED`, leases and unique dedupe keys.
- Reminder expiry is 35 minutes after due (was 20), so the sweep can recover lost wake-ups.
- Push subscription keys are encrypted (AES-256-GCM); Telegram link tokens are stored hashed.
- UTC storage; routine dates computed in the user's timezone; day rolls over at 03:00.
- Auth.js `next-auth@5.0.0-beta.32`, pinned, from Phase 2.
- `notification_schedules` moves from Phase 1 to Phase 6.
- Habits and routine activities are archived, not deleted. Money stored as integer kobo.
