# Kefi notifications: setup and testing

Sign-in setup (needed before any of this works) is in AUTH.md.

"Accepted by provider" means Apple or Telegram took the message. It does not prove your phone or watch showed it.

## 1. Accounts (all free)

1. **Neon** (neon.com): create a project, region Frankfurt. From Connect, copy the **pooled** string (`DATABASE_URL`) and the **direct** string, with pooling off (`DATABASE_URL_UNPOOLED`).
2. **Telegram**: message `@BotFather`, send `/newbot`. Keep the token and the bot username (without `@`).
3. **Upstash** (console.upstash.com), QStash: copy the URL, token, current signing key and next signing key.
4. **cron-job.org**: create an account (used in step 4).
5. **Vercel**: import `Modred14/kefi` if it is not already connected.

## 2. Local file

In Git Bash, in the project folder:

```bash
[ -f .env.local ] || cp .env.example .env.local
npm run secrets
```

Paste the printed values and your account values into `.env.local`.
`VAPID_SUBJECT` is `mailto:` followed by your email address. Never commit `.env.local`.

Keep these values. Changing `DATA_ENCRYPTION_KEY` or the VAPID keys means subscribing your devices again.

## 3. Database

```bash
npm run db:migrate
```

Migrations add tables and columns and never remove data. If your laptop and Vercel share one database, create a Neon branch as a backup first (Neon console, Branches, New branch).

## 4. Deploy and connect

1. In Vercel, Project, Settings, Environment Variables, add every variable from `.env.local` that has a value, for Production.
2. Set `APP_URL` to your production address, for example `https://your-project.vercel.app`, with no trailing slash.
3. Redeploy. Use the production address: preview deployments are protected and block Telegram and QStash.
4. On cron-job.org create a job:
   - URL: `<APP_URL>/api/scheduler/run`
   - Method: POST
   - Header: `Authorization: Bearer <CRON_SECRET>`
   - Schedule (custom): `*/30 0,5-23 * * *`, timezone Africa/Lagos
5. Run that job once with "Test run". Expect HTTP 200.

## 5. iPhone

1. Use iOS 16.4 or later (18.4 or later is better).
2. Open `APP_URL` in Safari, tap Share, then Add to Home Screen. Keep "Open as Web App" on if shown.
3. Open Kefi from the Home Screen and sign in with Google.
4. Go to Settings, Channels and tests. Tap **Enable notifications on this device**, then Allow.
5. In Settings, Notifications, Kefi: allow Lock Screen, Notification Centre, Banners and Sounds.
6. Turn off Focus modes while testing.
7. Telegram card: tap 1, then 2, then 3, and press **Start** in Telegram.

## 6. Test checklist

Lock the phone after pressing each "in 2 minutes" button. Also swipe Kefi away from the app switcher.

| Test | Phone shows | Phone vibrates | Watch shows | Watch vibrates |
|---|---|---|---|---|
| Web Push, send now | | | | |
| Web Push, 2 minutes, app closed, phone locked | | | | |
| Telegram, send now | | | | |
| Telegram, 2 minutes, app closed, phone locked | | | | |

Also note: watch model tested, companion app name, iOS version, and how late each scheduled test arrived.

## 7. Watch setup

1. Pair the watch using its companion app (the name is in the manual or on the box).
2. In iPhone Settings, Bluetooth, tap the (i) beside the watch and turn on **Share System Notifications** if shown.
3. In the companion app, enable notifications, then enable Telegram and any "Other apps" switch.
4. Turn on vibration on the watch and turn off its do-not-disturb mode.
5. Lock the iPhone before testing: some watches stay quiet while the phone is in use.

If Web Push reaches the phone but not the watch, and Telegram reaches both, select **Telegram** as the channel. Kefi never connects to the watch over browser Bluetooth.

## 8. Troubleshooting

| Problem | Check |
|---|---|
| No Enable button or "does not support" | Open Kefi from the Home Screen icon, not Safari |
| Permission denied | Settings, Notifications, Kefi. If missing, remove the icon and add it again |
| HTTP 403 in the log | VAPID keys or `VAPID_SUBJECT` differ between setup and Vercel. Fix, redeploy, subscribe again |
| Telegram Start does nothing | Tap "Register the bot webhook", create a new link |
| "QStash did not accept" | `QSTASH_` values and `APP_URL` in Vercel, then redeploy |
| Scheduled test stays Waiting | QStash console logs; then run the cron-job.org job |
| Nothing shows but log says accepted | Focus mode, iPhone notification settings |

## Local development

`npm run dev` can test the screen and "send now" in a desktop browser. Scheduled tests and Telegram linking need a public address, so they work only on the deployed app. A bot has one webhook; use a second bot if you register one elsewhere.
