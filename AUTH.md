# Kefi sign-in setup

Kefi lets one Google account in: the address in `ALLOWED_EMAIL`. Google sign-in is free.

## 1. Google Cloud

Open console.cloud.google.com, create a project called Kefi, then go to **Google Auth Platform**.

1. **Branding**: app name `Kefi`, your email as the support and contact address.
2. **Audience**: user type External. Leave it in Testing and add your own Gmail under Test users.
3. **Clients**, Create client, type **Web application**.
4. Authorised redirect URIs (exact, no trailing slash):
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-PROJECT.vercel.app/api/auth/callback/google` (your production address)
5. Copy the Client ID and Client secret. The secret may only be shown once.

## 2. Environment variables

| Name | Value |
|---|---|
| `AUTH_SECRET` | Run `npm run secrets` and copy only the `AUTH_SECRET` line |
| `AUTH_GOOGLE_ID` | Client ID |
| `AUTH_GOOGLE_SECRET` | Client secret |
| `ALLOWED_EMAIL` | The Gmail address you will sign in with |

Add them to `.env.local` and to Vercel (Settings, Environment Variables, Production), then redeploy.
Do not replace your existing VAPID keys or `DATA_ENCRYPTION_KEY` with new ones.
`SETUP_SECRET` is no longer used and can be deleted from both places.

## 3. Good to know

- The first sign-in takes over the account Phase 1 created, so subscribed devices and Telegram stay connected.
- Sessions use a signed cookie lasting 30 days, renewed while you use the app.
- Changing `ALLOWED_EMAIL` locks out the old account on its next request. The new one starts empty.
- Changing `AUTH_SECRET` signs every device out.
- Google sign-in inside the installed iPhone app has **not been tested**. If it fails there, report what you see.

## 4. Problems

| Message | Check |
|---|---|
| `redirect_uri_mismatch` | The redirect URI in Google must match your address exactly |
| "That Google account is not allowed" | `ALLOWED_EMAIL`, and which Google account you picked |
| "Sign-in is not set up" | The page names the missing variables |
| Sign-in fails after allowing | `AUTH_GOOGLE_SECRET`; Vercel function logs |
