# SAARTHI HR Portal

Recruiters from manually approved companies publish opportunities on SAARTHI and
review the students who apply to them. The Student Portal, Free/Premium plans,
eligibility engine, resume parsing and SaarthiAI are unchanged.

## Setup (once per Supabase project)

1. Open the Supabase SQL Editor and run
   `supabase/migrations/20261216120000_saarthi_hr_portal.sql`.
   It is additive and idempotent: it only creates new tables, functions and
   policies, and does not change any existing table, policy, function or row.
2. Make at least one SAARTHI administrator (this cannot be done through the app):
   ```sql
   insert into public.platform_admins (user_id)
   select id from auth.users where email = 'admin@your-domain.example';
   ```
   Use a **dedicated account** that is not a recruiter: since
   `20261228100000_saarthi_access_control.sql` a recruiter is never accepted as
   an administrator, even with a row in `platform_admins`. The full steps are in
   `supabase/manual/2026-12_admin_and_demo_company.sql`.
   The administrator signs in at `/hr/login/` and lands on `/hr/admin/`.
3. Keep **Confirm email** enabled in Supabase Auth. The database refuses to
   create a company for an unverified email in any case.

## Flow

| Step | Who | Result |
| --- | --- | --- |
| Register at `/hr/register/` with an official email | Recruiter | Public providers (Gmail, Yahoo, Outlook, Hotmail, …) rejected in the form, the server action and the database. |
| Click the Supabase confirmation link, log in | Recruiter | Company created as `email_verified` (or joined, if the email domain already has a company); membership `pending`. Email/website domain mismatch is flagged. |
| Complete industry, location, description | Company owner | Company `under_review`. |
| Approve / reject at `/hr/admin/` | Administrator | `approved` unlocks publishing and candidate access for the owner; further recruiters are approved individually. `rejected` removes access and hides the company's listings. |
| Create, save draft, publish, close opportunities | Approved recruiter | Published roles appear first in the student Find Opportunities page, labelled “Posted on SAARTHI by an approved employer”, separate from Jooble and sample listings. |
| Student opens the role and clicks Apply / Continue | Student | Existing application, eligibility and assessment flow; nothing new for students. |
| Review candidates, set recruitment status, add internal notes | Approved recruiter | Stored in `application_reviews`; the automated eligibility result is never modified. |

Company statuses: `pending` (reserved: awaiting email verification, no row is
created before verification), `email_verified`, `under_review`, `approved`,
`rejected`.

## Security model

* HR routes are guarded by `src/proxy.ts` (session) and, server-side, by
  `requireApprovedHr()`, which reads company and membership status from the
  database under the user's own session. Nothing is trusted from the browser.
* Recruiters get **no** new policies on student tables. Applicant data is read
  only through `hr_list_candidates()` / `hr_candidate_detail()`
  (SECURITY DEFINER), which return applicants of the caller's own approved
  company only, and only the resume the candidate checked against that role
  (parsed text; the PDF is never shared).
* Company status, membership status and admin rights have no write grants for
  API users; they change only through `admin_review_*()`, which require a row in
  `platform_admins`. There is no admin secret and no unauthenticated endpoint.
* Students cannot read recruitment reviews or internal notes.
* Only the publishable key is used; no service-role key anywhere in the app.

## Tests

```bash
npm run lint      # TypeScript
npm test          # unit tests incl. tests/hr-portal.test.ts
npm run build
# Database / RLS tests against a throwaway local PostgreSQL 14+:
PGHOST=/path/to/socket PGPORT=5432 PGUSER=postgres npm run test:db
```

`test:db` applies `supabase/tests/local_supabase_stub.sql` (a minimal local
stand-in for Supabase's `auth`/`storage` schemas and roles) and every migration
to a new temporary database, re-applies the HR migration to prove it is
idempotent, runs `supabase/tests/hr_portal_rls.test.sql` with synthetic
accounts only, then drops the database. Never run the stub against Supabase.

## Known limitations

* Company name and website cannot be edited after registration (prevents an
  approval being carried to a different company); an administrator would have
  to change them in SQL.
* Recruiters of the same company are approved by the SAARTHI administrator, not
  by the company owner.
* Students do not see the HR recruitment status of their application.
* A company opportunity uses SAARTHI's existing role-based assessment module
  (chosen from the title/category); custom per-company assessments are not
  supported.
