# SAARTHI – Setup, Data Model and Presentation Guide

This guide covers everything needed after the auth setup in
[`SUPABASE_AUTH_SETUP.md`](./SUPABASE_AUTH_SETUP.md).

## 0. Current setup status (14 Dec 2026)

| Item | Status |
| --- | --- |
| Both migrations run in the Supabase SQL Editor | Done (by project owner) |
| Assessment modules and question bank populated | Done |
| Site URL `https://saarthi-societalproject.vercel.app`, redirect URL `https://saarthi-societalproject.vercel.app/**` | Done |
| Sign-ups enabled, email confirmation disabled (presentation setting) | Done |
| Free and Premium demo accounts created and verified in `public.profiles` | Done |
| Vercel **Preview** env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `JOOBLE_API_KEY` | Done |
| Vercel **Production** env | As reported by the project owner (not verifiable from the repo): only the publishable key is set. `NEXT_PUBLIC_SUPABASE_URL` and `JOOBLE_API_KEY` must be added before a Production deploy. |
| Live integration test on the Preview (real Supabase + Jooble) | Passed, 43/43 checks (14 Dec 2026) |
| Vercel Deployment Protection | Temporarily disabled for testing; restore it after testing |
| Production deploy / merge to `main` | Not done (awaiting approval) |

Preview (feature branch alias):
`https://saarthi-societal-project-sem-iii-git-5df956-ssreenesh1529-3989.vercel.app`

> Preview deployments use their own `*.vercel.app` URL. Supabase redirects
> (password reset links) only go to URLs in the Redirect URL list, so add
> `https://saarthi-societal-project-sem-iii-git-5df956-ssreenesh1529-3989.vercel.app/**`
> as well if you want to test password reset on the Preview. Login and
> registration do not need it.

### Live Preview test coverage

Full report: `LIVE_TEST_REPORT.md`. Run in a real browser against the Preview, with real Supabase auth,
database, storage and Jooble:

- Registration, profile row, login redirect, logout.
- Live Jooble feed, listing details, Safe Apply Check, original listing link,
  saving a listing (persists after reload).
- Resume PDF upload to private storage, text extraction, evidence-based
  eligibility for two roles, clarifications, signed-URL file access (the same
  path without a signature is refused).
- Server-scored assessment (no answer key sent to the browser), timer,
  explanations, Free 3-per-day limit, simulated Premium, PDF report (403 on Free).
- A second account sees none of the first account's data.

Checked only on the local test stack: Jooble failure fallback and back-off,
the SQL-level RLS test suite, timer auto-submit at 00:00, screenshot comparison.

Test accounts created by the live run use `saarthi.livetest.*@example.com`.
To remove them, first delete their folders under `resumes/` in the Storage UI
(some projects refuse to delete a user who still owns files), then run this in
the SQL Editor (it also removes their profile, resume, attempt and saved rows):

```sql
delete from auth.users where email like 'saarthi.livetest.%@example.com';
```

## 1. Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + `.env.local` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel + `.env.local` | Publishable key (`sb_publishable_…`). No legacy anon key, no secret key. |
| `JOOBLE_API_KEY` | Vercel + `.env.local` (server only) | Jooble India key. Used only in server code (`src/lib/opportunities/jooble.ts`). |
| `JOOBLE_API_BASE_URL` | optional, testing only | Overrides `https://in.jooble.org/api`. Leave unset. |

No service-role / secret key is used anywhere. The `NEXT_PUBLIC_*` values are
inlined at build time, so redeploy after changing them.

## 2. Database migrations (run once per Supabase project)

Run both files **in order** in the Supabase Dashboard → SQL Editor (or with
`supabase db push`):

1. `supabase/migrations/20261214120000_saarthi_core_schema.sql`
2. `supabase/migrations/20261214120100_saarthi_assessment_bank.sql`

December 2026 fixes: run these in order, after the older migrations and **before**
deploying the matching code. None deletes data and all can be run again safely. The
third also replaces two policies on `applications` and fills its new columns for
existing applications to company listings (see the header of that file). For a
database that already holds data, follow `docs/PRODUCTION_MIGRATION_RUNBOOK.md`.

| File | Why it is needed |
| --- | --- |
| `20261228100000_saarthi_access_control.sql` | Recruiters can never act as administrators or approve themselves; demo companies are marked |
| `20261228110000_saarthi_assessment_integrity.sql` | Role-specific questions, the 80% rule and fullscreen interruptions are enforced on the server |
| `20261228120000_saarthi_explicit_applications.sql` | Applications exist only after Submit and keep the submitted resume and result; expired roles are closed; interview details |
| `20261228130000_saarthi_question_bank.sql` | At least 3 questions per skill, plus sales and HR modules |

Then follow `supabase/manual/2026-12_admin_and_demo_company.sql` (dedicated
administrator, demo company). Nothing in it runs automatically.

They create:

| Object | Purpose | Access for students |
| --- | --- | --- |
| `profiles` | Profile linked to `auth.users` (auto-created by trigger), includes `plan` (`free`/`premium`) | Read/update own row; **cannot** change `plan` (no column grant) |
| `resumes` | Uploaded resume metadata, extracted text and parsed fields | Own rows; storage path must start with own user id |
| `eligibility_checks` | Met / Missing / Unclear results with evidence and clarifications | Own rows |
| `applications` | Tracked applications and stage | Own rows |
| `saved_opportunities` | Saved listings (snapshot) | Own rows |
| `learning_progress` | Learning resource status | Own rows |
| `assessment_modules` | Module catalogue | Read (signed-in only) |
| `assessment_questions` | Question bank **with answer keys and explanations** | **No access** |
| `assessment_attempts` | Attempts, answers, server scores, per-skill results | Read own rows only; no direct insert/update |
| `start_assessment()` / `submit_assessment()` | `SECURITY DEFINER` functions: random questions + shuffled options, server scoring, time limit (60 s grace), Free plan limit (3 attempts / module / 24 h) | Execute (signed-in only) |
| `set_simulated_plan()` | Simulated subscription switch (no payment) | Execute (signed-in only) |
| Storage bucket `resumes` | Private, PDF only, 5 MB; objects under `<user id>/…` | Own folder only |

Row Level Security is enabled on every table. Scores and plans cannot be set
by the browser: scores are computed inside `submit_assessment()` and plans only
change through `set_simulated_plan()`.

To make plans admin-only (disable the simulated upgrade button):

```sql
revoke execute on function public.set_simulated_plan(text) from authenticated;
```

## 3. Free and Premium demo accounts

1. Register two accounts in the app (see the auth guide: turn "Confirm email"
   off, or create the users in Authentication → Users with "Auto Confirm User").
2. Make one of them Premium in the SQL Editor:

```sql
update public.profiles set plan = 'premium' where email = 'premium.demo@example.com';
```

Free accounts keep the whole workflow (listings, resume eligibility,
assessments with explanations, learning resources). Premium (simulated) adds
unlimited retests and the downloadable PDF progress report. The UI labels the
plan "Premium (simulated) · no real payment".

## 4. Live listings (Jooble India)

* The browser calls `/api/opportunities`; only the server calls Jooble.
* Results are cached for 6 hours per search (shared across server instances),
  each server instance stops at 80 requests per day, and a failed search is not
  retried for 10 minutes. Jooble's limit is 100 requests per day.
* Searches run when the student presses **Enter** in the search box.
* The page shows when the listings were last refreshed. If Jooble is not
  configured, fails or is rate-limited, the built-in sample listings are shown
  and labelled as samples.
* Listing details pages keep the original URL and source, and show the Safe
  Apply check (domain vs company, fees, sensitive data, personal contacts,
  unrealistic promises, cybercrime.gov.in and helpline 1930).

## 5. Resume analysis

* PDF only, up to 4 MB (Vercel request limit). The server checks the PDF
  signature, extracts text with `unpdf`, and parses contact details, education,
  skills, experience and projects with rules (no AI, nothing invented).
* Signed-in students: the file is stored privately at `resumes/<user id>/…`
  and opened with a 60-second signed URL.
* Each requirement is **Met** (quoted resume line, equivalent terms such as
  "React.js" for React), **Missing**, or **Unclear** (only a related skill found,
  unreadable/scanned text, or a criterion a resume cannot prove). Students can
  add clarifications to Unclear items; these are labelled "self-declared".

## 6. Presentation checklist

- [ ] Vercel env vars set (section 1) and the preview redeployed.
- [ ] Both migrations run in the Supabase SQL Editor.
- [ ] Auth settings from `SUPABASE_AUTH_SETUP.md` (Site URL, redirect URLs, email confirmation).
- [ ] Free and Premium demo accounts created (section 3).
- [ ] A text-based PDF resume ready (not a scanned image).
- [ ] Open `/opportunities` once before presenting to warm the Jooble cache.

## 7. Demo script (about 8 minutes)

1. **Home → Login** with the Free demo account. Show that `/dashboard` needs a login.
2. **Find Opportunities**: point out "Jooble listings last refreshed …" and the
   sample listings below. Search "react" and press Enter.
3. **Open a Jooble listing**: original source and link, Safe Apply card
   (confirmed facts vs warnings, "cannot guarantee", 1930 / cybercrime.gov.in).
   Click **Save Opportunity**, then **Apply / Continue**.
4. **Resume**: upload the PDF. Show extracted details, then Met / Missing /
   Unclear with quoted evidence. Switch the role in the selector to show a
   different result. Add a clarification to an Unclear item.
5. **Proceed to Assessment**: the role-specific module, randomised questions,
   server timer. Submit. Show score, skill breakdown and explanations.
6. **Dashboard**: progress tracker, activity, saved opportunity; **My
   Applications** shows the stage; **Skill Report** shows demonstrated skills and
   improvement areas; **Learning Resources** lists NPTEL / SWAYAM first.
7. **Free vs Premium**: on the Free account the PDF report is locked and a 4th
   attempt in 24 h is refused. Log in as the Premium account (or click "Try
   Premium (simulated)") and download the PDF report.
8. **Logout**: log out and open "Open Student Workspace" to show that the
   workspace needs a login.
