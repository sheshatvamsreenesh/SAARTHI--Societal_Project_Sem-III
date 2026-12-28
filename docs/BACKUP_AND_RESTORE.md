# Backup and restore test

Production is only read. Everything is written to your computer and to a separate
test project. Commands work in PowerShell, Command Prompt, macOS and Linux terminals.

| Name used below | Meaning |
| --- | --- |
| `PROD_REF` | Reference of the SAARTHI project (in its dashboard address after `/project/`) |
| `TEST_REF` | Reference of the new test project. **Never the same as `PROD_REF`** |
| `PROD_URL`, `TEST_URL` | Session pooler connection string of each project, with its password |

The backup holds personal data, password hashes and login tokens. Never commit,
email or upload it, and never paste a connection string or password in a chat.

## A. Prepare

1. Install Docker Desktop (and start it), Node.js, Git and PostgreSQL 17 (for `psql`).
   Check:

   ```bash
   docker info
   ```
   ```bash
   psql --version
   ```
2. Create a private folder **outside the repository**, open a terminal in it, and
   create the folder for the PDFs:

   ```bash
   mkdir files
   ```
3. In the SAARTHI project press **Connect**, choose **Session pooler** and copy the
   connection string. Replace `[YOUR-PASSWORD]` with the database password. Special
   characters must be URL-encoded (`@` is `%40`, `#` is `%23`, `$` is `%24`, `/` is `%2F`).

   If nobody knows the password, it has to be reset under Database, Settings. That
   changes a production setting, so decide it first. The website does not use it.

Do not use `supabase link` or `--remote=PROD_REF` for the database commands: without a
password the tool may create a login role in production. `PROD_URL` only reads.

## B. Back up (reads production)

1. Database:

   ```bash
   npx supabase@3.8.0 db dump --remote="PROD_URL" -f roles.sql --role-only
   ```
   ```bash
   npx supabase@3.8.0 db dump --remote="PROD_URL" -f schema.sql
   ```
   ```bash
   npx supabase@3.8.0 db dump --remote="PROD_URL" -f data.sql --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
   ```
2. Resume PDFs. The first command opens the browser to sign in to Supabase:

   ```bash
   npx supabase@3.8.0 login
   ```
   ```bash
   npx supabase@3.8.0 storage cp -r ss:///resumes files --remote=PROD_REF --experimental
   ```

   `files/resumes` must now hold one PDF per stored file (nine on 28 December 2026).
3. Right away, run `supabase/manual/verify_backup.sql` in production (read only) and
   keep the result. If someone uses the site between the export and this query, the
   results can differ: then repeat part B at a quiet time.
4. Auth settings are not in the export. Write down, or take screenshots of, the pages
   under **Authentication**: Sign In / Providers, URL Configuration, Emails (templates
   and SMTP), Sessions, Rate Limits, Hooks. Known on 28 December 2026: sign-up on,
   only the Email provider on, **Confirm email off**, phone, SAML and passkeys off.

## C. Restore into a test project (never production)

1. Create a new Supabase project, for example `saarthi-restore-test`: same region
   (`eu-west-1`), PostgreSQL 17, a new password. Copy its `TEST_REF` and `TEST_URL`.
   The Free plan allows two active projects.
2. In the **test** project's SQL Editor run
   `supabase/manual/restore_prepare_empty_project.sql`. It stops by itself in a project
   that already contains SAARTHI. Without it the copy can give browser users more access
   than the original.
3. Check that the address below contains `TEST_REF`, then restore:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command "SET session_replication_role = replica" --file data.sql --dbname "TEST_URL"
   ```

   After an error nothing is kept, so it can be repeated. For errors about
   `supabase_admin` or `cli_login_postgres`, see the troubleshooting notes in Supabase's
   guide (link below).
4. In the **test** project's SQL Editor run
   `supabase/manual/restore_auth_and_storage_rules.sql`: the sign-up trigger and the
   three file access rules, which the export leaves out.
5. Upload the PDFs. The bucket and its settings already came with the data. Check the
   reference twice:

   ```bash
   npx supabase@3.8.0 storage cp -r files/resumes ss:/// --remote=TEST_REF --experimental
   ```
6. Set the test project's Auth settings to the values from part B, step 4. For a test
   copy leave custom SMTP empty, so that it cannot email real users.

## D. Verify

All must pass, otherwise the backup does not count.

1. Run `supabase/manual/verify_backup.sql` in the test project. Every line must equal the
   production result: rows and contents of all tables, login accounts, bucket, files,
   functions, triggers, access policies and permissions.
2. The file list is copied with the database, so also prove that the PDFs themselves are
   there. Download them from the test project and compare. No output means identical:

   ```bash
   mkdir check
   ```
   ```bash
   npx supabase@3.8.0 storage cp -r ss:///resumes check --remote=TEST_REF --experimental
   ```
   ```bash
   git diff --no-index --stat files check
   ```
3. Only after steps 1 and 2: in the **test** project add a made-up user under
   Authentication, Users. A row for it must appear in `profiles` (sign-up trigger).

## E. Afterwards

- Put the three `.sql` files and `files` in an encrypted archive, in two safe places.
- Delete `check`, sign out with `npx supabase@3.8.0 logout`, and clear the terminal
  history, because it contains the passwords.
- Delete the test project when it is no longer needed: it holds real personal data.

Source: [Supabase, Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
