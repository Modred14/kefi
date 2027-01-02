# Kefi: Architecture and Feasibility Report (Phase 0)

Checked 2027-01-01. Platform facts change; re-verify at the start of the phase that depends on them.

Confidence labels used below:
- **Documented**: stated in vendor or platform documentation (or a recent report of it).
- **Estimate**: my calculation, to be measured later.
- **Unverified**: can only be settled on your physical devices.

## 1. Verdict

Kefi is feasible on free tiers, with these constraints:

1. Reminders need an external scheduler. Vercel Hobby cannot do it alone.
2. A scheduler that polls every minute would exhaust Neon's free compute. Kefi schedules precise wake-ups instead.
3. iPhone web push has no YES / NO / LATER buttons. Tapping opens a response page.
4. Neither watch is verified. Nothing here promises that your watch will show or vibrate.
5. Kefi is not an alarm clock. Keep a real iPhone alarm for 05:30.

## 2. Repository inspection

- `github.com/Modred14/kefi` is public and **empty** (no commits). There is no existing code to preserve.
- Base commit for Phase 0: none.
- Because the repo is public, nothing secret may ever be committed. Consider making it private.

## 3. Four different things

| Layer | What it means | Can Kefi observe it? |
|---|---|---|
| Provider acceptance | Apple's push service or Telegram accepted the message | Yes |
| Phone delivery | The iPhone actually showed it | No. Only a tap or response is evidence |
| Watch mirroring | The watch received the notification from iOS over Bluetooth | No |
| Watch vibration | The watch buzzed, per its own firmware and settings | No |
| Interactive actions | Buttons that answer without opening the app | Telegram: in the Telegram app. iOS web push: no. Watch: assume no |

Success at one layer says nothing about the next. The UI will say "accepted by provider", never "delivered".

## 4. iPhone PWA and Web Push (Documented)

- Web push works on iOS 16.4+ only for web apps **added to the Home Screen**.
- The permission prompt must follow a direct tap.
- Every push must show a notification. Silent pushes can get the permission revoked.
- iOS 18.4+ supports Declarative Web Push. Kefi will send a payload that is declarative and also handled by the service worker.
- Notification action buttons are not supported in Safari on iOS.
- From iOS 26, sites added to the Home Screen open as web apps by default. A manifest is still included.
- A WebKit bug report says `tag` does not replace an earlier notification with Declarative Web Push. Do not rely on it for deduplication.
- HTTPS is required, so iPhone testing needs a deployed URL.

Practical limits: Focus and Sleep modes can silence or delay Kefi. A web app cannot override them.
Set `VAPID_SUBJECT` to a real `mailto:` address.

## 5. Smartwatches (Unverified)

I found no official documentation for the Drasure S9 Ultra3 Pro Max or a "generic 1.99-inch IP67" watch.

What is known: Apple provides ANCS, a Bluetooth service that lets accessories read iOS notifications.

What is likely but not confirmed for your watches:
- The watch or its companion app needs "Share System Notifications" allowed on the iPhone.
- Some cheap companion apps forward only selected apps. Without an "Other apps" switch, a home-screen web app may never reach the watch.
- Telegram may be in the app list when Kefi is not.
- Vibration is controlled by the watch. A web app cannot command it.

Kefi will not use Web Bluetooth. iOS 26.3's "Notification Forwarding" setting is an EU measure and is not part of this design.

Decision rule for Phase 1: test Web Push on the watch. If it does not mirror, test Telegram. Choose the channel that actually buzzes.

## 6. Telegram

- Linking: `https://t.me/<bot>?start=<token>`. The parameter allows up to 64 characters (A-Z, a-z, 0-9, `_`, `-`). Token is random, single-use, stored hashed, expires in 10 minutes.
- The user must press Start before the bot can message them.
- Inline keyboard buttons give YES / NO / LATER. `callback_data` is limited to 64 bytes.
- The webhook is verified with `secret_token`, sent as `X-Telegram-Bot-Api-Secret-Token`. The chat ID must also match the linked account.
- One webhook per bot: use a separate bot for local development.

## 7. Scheduling

### 7.1 Options

| Option | Free limits | Verdict |
|---|---|---|
| Vercel Cron (Hobby) | Once per day, any time within the hour | Unusable |
| Vercel Schedules (Hobby, beta) | Every 15 min at most, 15 min jitter, 5,000 runs per period | Too imprecise |
| GitHub Actions schedule | 5 min floor, can be delayed | Not used |
| cron-job.org | Down to every minute, 30 s request timeout | Safety sweep |
| Upstash QStash | 1,000 messages per day, delayed delivery | **Primary** |
| pg_cron on Neon | Runs only while compute is awake | Unusable |

### 7.2 The Neon constraint

Neon Free gives 100 CU-hours per project per month and suspends compute after 5 idle minutes.
A per-minute (or per-5-minute) poll never lets it suspend: 0.25 CU x 720 h = **180 CU-hours**, over the limit.
QStash per minute would also be 1,440 messages per day, over its free 1,000.

### 7.3 Chosen design

```
Postgres (source of truth: what is due, and when)
   |  publish one delayed QStash message per distinct due minute
QStash ----------------------> POST /api/scheduler/run  (signature verified)
cron-job.org every 30 min ---> POST /api/scheduler/run  (bearer secret)
                                  1. plan today's and tomorrow's occurrences
                                  2. claim due rows atomically
                                  3. recheck completion, quiet hours, limits
                                  4. send, record attempt
                                  5. publish the next wake-up
```

- A QStash message carries no content, only "wake up". Late, duplicate or obsolete wake-ups are harmless.
- The sweep repairs lost wake-ups. It runs 05:00 to 00:30 Lagos time.
- **Estimate**: about 50 reminders plus 39 sweeps per day, each keeping Neon awake up to ~5.5 min, is at most ~60 CU-hours per month before normal app use. Overlaps lower it. Phase 6 measures real usage.
- Your laptop and browser play no part. Everything runs on Vercel, QStash, cron-job.org and Neon.

Both services are free and need an account. No paid service is introduced.

## 8. Duplicate prevention and reliability

- **One row per reminder**: unique `(user_id, dedupe_key)`, for example `habit:12:2027-01-02:3`.
- **Atomic claim**: one `UPDATE ... WHERE id IN (SELECT ... FOR UPDATE SKIP LOCKED) RETURNING`, with a lease so a crashed run is recoverable. Works with Neon's HTTP driver.
- **Attempts**: unique per occurrence, channel, target and attempt number.
- **Limit of the guarantee**: if a run dies after the provider accepts but before it is recorded, a retry can send twice. Exactly-once delivery is not possible. Kefi prevents duplicates under normal operation.
- **Retries**: network, 429 and 5xx retry after 1, 5 and 15 min, never past the expiry time.
- **Dead subscriptions**: 404 or 410 marks the subscription revoked.
- **No backlog**: each occurrence has `expires_at` (default due + 35 min, longer than the sweep interval). Older ones become `expired`, unsent.
- **Routine edits**: pending rows from an older `schedule_version` are cancelled.
- **Bundling**: reminders due together become one message. A bundle links to a page listing each item.
- **Channels**: one primary channel. Fallback only on a provider error, to avoid double buzzing.

## 9. Responding to reminders

- Each accountability reminder has a random response token, stored hashed and bound to one occurrence and routine date.
- iOS: tap opens `/respond/<token>`. Opening it changes nothing; only a button press (POST) does.
- Telegram: callback button, validated server-side.
- A token is single-use and expires when its routine day ends, so yesterday's notification cannot change today.
- YES stops that habit's reminders for the day and never invents a quantity. NO schedules the next one 100 to 140 min later. LATER snoozes 30 min.
- The random interval is drawn once and saved as `next_reminder_at`.

## 10. Time rules

- Timestamps are stored as UTC `timestamptz`. Each user has an IANA timezone (default `Africa/Lagos`).
- **Routine day** starts at 03:00 local (configurable). So 00:00 sleep on 2 Jan belongs to 1 Jan. Habit check-ins before 03:00 also count for the previous day.
- Accountability reminders stop at 23:00. Routine reminders run to 00:00. Quiet hours start after the bedtime reminder.
- The 23:40 daily review is a fixed routine reminder, so the 23:00 cut-off does not cancel it.
- The limit of five applies per habit per routine day.
- The default routine allows 5 h 30 min of sleep (00:00 to 05:30), below the usual 7 h adult recommendation. Kefi will show the warning you asked for and will not reward less sleep.
- Your defaults ask "have you coded today?" at 12:00, before the 12:30 coding block, and ask about reading at 13:00, during it. Both times are kept and editable.

## 11. Stack

Versions that resolved together in a lockfile-only install on 2027-01-01 (not yet built or run):

| Package | Version |
|---|---|
| next | 16.5.3 (Node >= 20.9) |
| react, react-dom | 19.3.1 |
| tailwindcss | 4.3.3 (from your scaffold) |
| drizzle-orm / drizzle-kit | 0.45.4 / 0.31.11 (1.0 is still beta) |
| @neondatabase/serverless | 1.2.2 |
| next-auth (no database adapter) | 5.0.0-beta.32 |
| web-push | 4.0.0 (ES module) |
| @upstash/qstash | 2.13.0 |
| framer-motion / recharts / lucide-react | 15.1.0 / 3.11.3 / 1.98.0 |
| zod | 4.6.7 |
| vitest | 5.1.2 (Node ^22.12, ^24 or >= 26) |
| eslint / eslint-config-next | 10.x (from your scaffold) / 16.5.3 |

Use Node 22 LTS or 24.

**Auth.js (approved; pinned in Phase 2).** Auth.js v5 has never left beta, and the project is now maintenance-only under the Better Auth team. Its stable line is v4. Recommendation: `next-auth@5.0.0-beta.32`, pinned exactly, because it fits the App Router and you asked for Auth.js. Alternatives: v4.24.15 (stable) or Better Auth (a change to your stack).

`npm audit` reports 4 moderate findings, all from an old `esbuild` inside `drizzle-kit` (a development tool). Do not run `npm audit fix --force`; it downgrades drizzle-kit.

Additions beyond your list, each needed: `@neondatabase/serverless` (driver), `web-push`, `@upstash/qstash`, `zod` (validation), `vitest` (tests).

## 12. Database design

Every user-owned table has `user_id` (FK), `created_at`, `updated_at`.

| Table | Key columns and constraints | Phase |
|---|---|---|
| users | email unique, google_sub unique, name, image. Sessions are JWT cookies, so there is no accounts or session table | 1 (minimal), 2 |
| user_settings | user_id PK, timezone, day_start, wake, bedtime, quiet hours, channel, personality, theme, privacy, daily limits | 2 |
| push_subscriptions | endpoint unique, p256dh, auth (encrypted), device label, revoked_at | 1 |
| telegram_connections | user_id unique, chat_id unique, revoked_at | 1 |
| telegram_link_tokens | token_hash unique, expires_at, used_at | 1 |
| notification_schedules | type, source, local time, weekdays, interval rules, version, enabled | 6 |
| notification_occurrences | dedupe_key unique per user, routine_date, due_at, expires_at, status, lease_until, response token hash, response; index (status, due_at) | 1, 6 |
| notification_attempts | occurrence_id, channel, target, attempt_no (unique together), result, error | 1 |
| routine_activities | title, start_time, duration, weekdays, position, reminder options, habit_id, archived_at | 4 |
| routine_entries | activity_id + routine_date unique, status, rescheduled_to, title snapshot | 4 |
| habits | type, target, unit, weekdays, paused_at, archived_at | 5 |
| habit_versions | habit_id, effective_from, target, weekdays | 5 |
| habit_records | habit_id, routine_date, amount, source, source_id (unique when present) | 5 |
| habit_day_states | habit_id + routine_date unique, checked_in, reminder_count, next_reminder_at | 5, 6 |
| daily_priorities | routine_date + position (1-3) unique | 3 |
| focus_sessions | started_at, paused, accumulated seconds; one active per user | 8 |
| expenses, income | amount_kobo bigint > 0, category or source, date | 9 |
| client_contacts | name, contacted_on, follow_up_at, status | 9 |
| daily_reviews | routine_date unique | 11 |
| personal_goals, goal_milestones, goal_habits | period, target, progress, deadline | 11 |

History rules: deletes of routine and habits are archives. `habit_versions` keeps past targets so analytics are not rewritten.
Double counting: a linked routine completion writes a `habit_records` row with a unique `source_id`. Duration habits only gain the time actually recorded.

## 13. Folder structure

```
kefi/
  drizzle/                    SQL migrations
  public/                     sw.js, icons/
  src/
    app/
      (auth)/signin/
      (app)/                  page.js (Home), routine/, habits/, insights/, settings/
      respond/[token]/
      api/                    auth/, push/, telegram/, scheduler/, respond/
      manifest.js
    components/               ui/, companion/, feature folders
    lib/
      db/                     schema, client, queries
      notifications/          channels, planner, dispatcher, messages
      time/                   routine-day and timezone helpers
      auth.js, env.js, validation/
    proxy.js                  Next 16 name for middleware
  tests/
```

## 14. Security

- Every API route checks the session and that the row belongs to the user.
- Only `ALLOWED_EMAIL` with a Google-verified address can sign in.
- Webhooks and scheduler verify a signature or secret.
- Phase 1 comes before Google sign-in, so its test screen is locked with a temporary `SETUP_SECRET`, removed in Phase 2.
- Privacy mode sends a generic lock-screen text.
- Sign-out removes that device's push subscription and private caches.
- Local and production use separate Neon branches.

## 15. Environment variables

See `.env.example`. Server-only unless prefixed `NEXT_PUBLIC_`.

## 16. Phase 1 plan

**Build**: installable PWA, service worker, VAPID subscription, encrypted subscription storage, test now, test in 2 minutes (QStash), Telegram linking and test, attempt logs, channel selection, test status screen, iPhone guide, watch checklist.

**Files**: `package.json`, lockfile, config files, `.gitignore`, `drizzle/`, `public/sw.js`, icons, `src/app/` (test screen, manifest, api routes), `src/lib/`, `tests/`, `NOTIFICATIONS.md`.

**Dependencies**: next, react, react-dom, tailwindcss, drizzle-orm, drizzle-kit, @neondatabase/serverless, web-push, @upstash/qstash, zod, vitest, eslint.

**Acceptance criteria**:
1. Lint, tests and build pass.
2. Kefi installs on your iPhone and subscribes after a tap.
3. A test push and a 2-minute scheduled push arrive with the app closed. (Device)
4. Telegram links with a one-time token and a test message arrives. (Device)
5. Logs show accepted or failed, never "delivered".
6. You record whether each channel shows and vibrates on the watch. (Device)

**Limitations**: I cannot test your iPhone or watch. Scheduled tests need a public URL, so Phase 1 needs a Vercel deployment, which needs your approval.

## 17. Sources

- https://webkit.org/blog/16574/webkit-features-in-safari-18-4/
- https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
- https://caniuse.com/mdn-api_notification_actions
- https://bugs.webkit.org/show_bug.cgi?id=319860
- https://developer.apple.com/library/archive/documentation/CoreBluetooth/Reference/AppleNotificationCenterServiceSpecification/Introduction/Introduction.html
- https://www.macrumors.com/2025/12/15/ios-26-3-notification-forwarding/
- https://core.telegram.org/bots/features
- https://core.telegram.org/bots/api
- https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing
- https://vercel.com/docs/schedules/limits
- https://neon.com/faqs/free-plan-limits-and-quotas
- https://neon.com/guides/why-cron-job-keeps-neon-awake
- https://upstash.com/pricing/qstash
- https://cron-job.org/faq/
- https://better-auth.com/blog/security-update-july-2026
