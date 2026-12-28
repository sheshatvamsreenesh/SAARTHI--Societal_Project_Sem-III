# Production migration runbook (December 2026 fixes)

Every step marked **APPROVAL** changes production and waits for the project
owner's explicit approval. Do the steps in order and stop at the first problem.

## Step 1: Backup and restore test (production is only read)

The project is on Supabase's Free plan, which has no automatic backups.

You need: Docker Desktop (running), Node.js, `psql` 17 and the database password.
Work in a new private folder **outside this repository**. The files hold personal
data, password hashes and login tokens: never commit, email or upload them.

If you do not know the database password, resetting it in the dashboard changes a
production setting, so treat that as an **APPROVAL** step.

1. In the SAARTHI project, press **Connect** and copy the **Session pooler**
   connection string. Put the password in it (special characters URL-encoded).
2. Export. Replace `SOURCE_URL` and keep the quotes:

   ```bash
   npx supabase db dump --remote="SOURCE_URL" -f roles.sql --role-only
   ```
   ```bash
   npx supabase db dump --remote="SOURCE_URL" -f schema.sql
   ```
   ```bash
   npx supabase db dump --remote="SOURCE_URL" -f data.sql --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
   ```

   All three files must exist and not be empty.
3. The export does not contain the uploaded resume PDFs. Download the `resumes`
   bucket separately (Dashboard, Storage). The migrations do not touch these files.
4. Create a **new, empty** Supabase project (for example `saarthi-restore-test`) and
   copy its own connection string. Check the project reference: it must **not** be
   the SAARTHI one.
5. Restore into the new project. Replace `TEST_URL`:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command 'SET session_replication_role = replica' --file data.sql --dbname "TEST_URL"
   ```

   If `roles.sql` or an `OWNER TO "supabase_admin"` line is refused, follow the
   troubleshooting notes in Supabase's guide (link below).
6. In the **new** project's SQL Editor, run
   `supabase/manual/restore_auth_and_storage_rules.sql`.
7. Run this in both projects. The results must be the same:

   ```sql
   select (select count(*) from auth.users) as users, (select count(*) from public.profiles) as profiles,
     (select count(*) from public.applications) as applications, (select count(*) from public.resumes) as resumes,
     (select count(*) from public.eligibility_checks) as checks, (select count(*) from public.assessment_attempts) as attempts,
     (select count(*) from public.application_reviews) as reviews, (select count(*) from public.company_opportunities) as opportunities,
     (select md5(string_agg(a::text, '|' order by a.id)) from public.applications a) as applications_fingerprint,
     (select md5(string_agg(p::text, '|' order by p.id)) from public.profiles p) as profiles_fingerprint;
   ```
8. Optional but recommended: rehearse steps 2 and 3 in the new project.
9. Keep the files somewhere safe and encrypted. Delete the test project when finished:
   it holds a full copy of the personal data.

Make a fresh export right before step 3 if anything changed since this one.

**If production ever has to be recovered:** an export is restored into a *new, empty*
project, not over the existing one. The site is then pointed to that project (Vercel
variables, Auth settings and stored files are set up again).

## Step 2: Replacement administrator, before any migration

A recruiter is currently the only administrator. The first migration stops with
`SEPARATE_ADMIN_REQUIRED`, changing nothing, until a separate one exists.

1. On the live site, register a **new** account with the normal student form at
   `/register/`. Use an address that is not used by a student, recruiter or
   protected account. Confirm its email.
2. **APPROVAL.** In the SQL Editor, replace the placeholder and run. It must return one row:

   ```sql
   insert into public.platform_admins (user_id)
   select u.id from auth.users u
    where u.email = 'REPLACE-WITH-NEW-ADMIN-EMAIL' and u.email_confirmed_at is not null
      and not exists (select 1 from public.company_recruiters r where r.user_id = u.id)
   returning user_id;
   ```
3. Verify: sign in as the new account at `/login/`, then open `/hr/admin/`. The page
   "Company approvals" must list the company. Do not press Approve or Reject.
4. The recruiter's row in `platform_admins` stays. It keeps working until the first
   migration, which ends administrator rights for every recruiter. Removing the row
   afterwards is optional and a separate **APPROVAL**.

## Step 3: Migrations (APPROVAL)

Check first (read only). `will_be_marked` is the number of applications that
migration 3 marks as submitted:

```sql
select
  (select count(*) from public.platform_admins a where not exists (select 1 from public.company_recruiters r where r.user_id = a.user_id)) as separate_admins,
  count(*) filter (where user_id not in ('c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', '8e2d788a-0b59-4abe-8097-f32fa1c9ec95', '43752d07-c84a-4070-b68a-dc25190abdae')) as will_be_marked,
  count(*) filter (where user_id in ('c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', '8e2d788a-0b59-4abe-8097-f32fa1c9ec95', '43752d07-c84a-4070-b68a-dc25190abdae')) as left_untouched,
  md5(string_agg(applications::text, '|' order by id) filter (where user_id in ('c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', '8e2d788a-0b59-4abe-8097-f32fa1c9ec95', '43752d07-c84a-4070-b68a-dc25190abdae'))) as untouched_fingerprint
from (select id, user_id, opportunity_id, opportunity, assessment_module_id, stage, eligibility_status, assessment_status, created_at, updated_at
        from public.applications) applications
where opportunity_id like 'co-%';
```

Write the result down. Then run each file by itself, with `begin;` before and
`commit;` after its contents. If one fails, nothing of that file is kept: stop.

1. `20261228100000_saarthi_access_control.sql`
2. `20261228110000_saarthi_assessment_integrity.sql`
3. `20261228120000_saarthi_explicit_applications.sql`
4. `20261228130000_saarthi_question_bank.sql`

Run the check again: `left_untouched` and `untouched_fingerprint` must be the same.

## Step 4: Merge and deploy (APPROVAL)

Merge soon after step 3: merging to `main` deploys the site, and the old site does not
fully work with the new database. Test only with separate test accounts.

Applications that were left untouched show as "Not Submitted". Recruiters see them
only after the student presses Submit Application, while the role is still open. An
earlier recruitment status and notes are kept and appear again then.

Source: [Supabase, Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
