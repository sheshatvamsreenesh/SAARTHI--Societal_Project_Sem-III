# SAARTHI: Supabase Authentication Setup

This guide covers the one-time Supabase and Vercel settings needed for real
student login, plus the checklist for preparing demo accounts before a
presentation.

## 1. Environment variables

Set these in **Vercel → Project → Settings → Environment Variables** (Production
and Preview), and in `.env.local` for local development. Redeploy after changing
them: `NEXT_PUBLIC_*` values are built into the app at build time.

| Variable | Where to find it | Exposure |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys → **Publishable key** (`sb_publishable_...`) | Public |
| `JOOBLE_API_KEY` | Jooble API (used in a later phase) | **Server only** |

Never use the **secret key** (`sb_secret_...`) or the legacy `service_role` key
in this app. Neither is needed.

If the Supabase variables are missing, the auth forms show "service not
connected" messages and the Demo Student Workspace keeps working.

## 2. Supabase Auth settings (Dashboard → Authentication)

### Email provider
**Sign In / Providers → Email:** enabled.

### Email confirmation (required decision for the demo)
**Sign In / Providers → Email → "Confirm email"**

- **Recommended for the presentation: turn "Confirm email" OFF.**
  Registration then signs the student in immediately and opens the dashboard.
  No email is sent, so there are no delivery delays, spam-folder problems or
  email rate limits during a live demo.
- If you keep it **ON**, registration shows *"Account created. Please check
  your inbox..."* and login is blocked until the link is clicked. Supabase's
  built-in email service sends only a few emails per hour and may be delayed.
  Do not rely on it live.

### Prepared demo accounts (do this before the presentation)
Create the accounts you will log in with on stage in advance:

1. **Authentication → Users → Add user → Create new user**
2. Enter the email and a password (at least 8 characters).
3. Tick **"Auto Confirm User"**. The account can then log in immediately
   whatever the "Confirm email" setting is.
4. Optional: to show a proper name in the dashboard header, register through
   the app's Register page instead (with "Confirm email" OFF). That stores the
   full name the student enters.
5. Log in once on the deployed site to confirm it works.

### URL configuration
**Authentication → URL Configuration**

- **Site URL:** `https://saarthi-societalproject.vercel.app`
- **Redirect URLs** (add each):
  - `https://saarthi-societalproject.vercel.app/**`
  - `http://localhost:3000/**`
  - Your Vercel preview domain pattern, if testing previews, e.g.
    `https://*-<your-vercel-team>.vercel.app/**`

Email links (sign-up confirmation and password reset) come back to
`/auth/callback/` and are refused by Supabase if the domain is not listed here.

### Password reset
The Forgot Password page sends a reset email. The link opens **Set a New
Password** (`/reset-password/`). For security (PKCE), the link must be opened
**in the same browser** that requested it. Otherwise the app asks the student
to request a new link.

## 3. How access control works

| Request | Result |
|---|---|
| `/dashboard/*` with a valid Supabase session | Allowed, shows the signed-in student |
| `/dashboard/*` in Demo Student Workspace mode | Allowed, shows sample data only |
| `/dashboard/*` with neither | Redirected to `/login/?next=...`; returns there after login |

- `src/proxy.ts` (the Next.js 16 replacement for middleware) refreshes the
  session cookies and enforces the rule above. The dashboard layout checks it
  again on the server.
- Sessions are verified with `supabase.auth.getClaims()`, never by trusting
  cookies alone.
- **Demo mode** is entered from "Open Demo Student Workspace", "Preview
  Student Workspace" or "Student Workspace (Demo)". It sets an httpOnly
  `saarthi_demo_workspace` cookie for 12 hours and never exposes a real
  user's data. Logout leaves demo mode; a real login replaces it.
- If Supabase is unreachable, login shows a friendly message and the Demo
  Student Workspace still works.

## 4. Presentation-day checklist

- [ ] Vercel env vars set for Production (and Preview), then redeployed
- [ ] Vercel → Settings → Build & Development: Output Directory **not**
      overridden (leave the Next.js default)
- [ ] "Confirm email" OFF, **or** demo accounts created with "Auto Confirm User"
- [ ] Site URL and Redirect URLs configured
- [ ] Logged in and out once on the deployed site with each demo account
- [ ] Demo Student Workspace button tested as a fallback

> Next: run the database migrations and follow the presentation checklist in [`SETUP_AND_DEMO.md`](./SETUP_AND_DEMO.md).
