# Kefi: Project Status

Last updated: 2027-01-01
Base commit: none (repository was empty)

## Completed phases
- Phase 0: feasibility and architecture (documents only), awaiting approval

## Current phase
- Phase 0. Phase 1 has not started.

## Pending approvals
1. Architecture, including QStash (primary) + cron-job.org (safety sweep).
2. Auth.js version: `next-auth@5.0.0-beta.32` pinned (recommended), v4.24.15, or Better Auth.
3. Routine day rolls over at 03:00.
4. A Vercel deployment during Phase 1 so the iPhone can be tested.

## Pending tasks
- Phase 1: notification proof of concept
- Phases 2 to 13

## Known issues and risks
- Watch mirroring and vibration are unverified for both watches.
- iOS web push has no action buttons.
- Neon free compute usage under the scheduler design is an estimate.
- Auth.js v5 is beta and maintenance-only.
- 4 moderate `npm audit` findings via drizzle-kit (development only).
- The repository is public.

## Test results
| Check | Result |
|---|---|
| Lockfile-only dependency resolution | Passed (exit 0) |
| `npm audit` | 4 moderate, dev tooling |
| Lint, unit tests, build | Not applicable: no application code yet |
| iPhone, Telegram, watch | Not tested |

## Architectural decisions
- Postgres is the source of truth; schedulers only wake the app.
- One delayed QStash message per due minute; no per-minute polling.
- Atomic claim with `FOR UPDATE SKIP LOCKED`; unique dedupe keys.
- UTC storage; routine dates computed in the user's timezone.
- Habits and routine activities are archived, not deleted.
- Money stored as integer kobo.
