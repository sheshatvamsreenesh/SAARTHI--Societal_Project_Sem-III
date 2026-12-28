#!/usr/bin/env bash
# LOCAL TEST ONLY. Applies the stub + every migration to a fresh throwaway
# database on a local PostgreSQL and runs the HR portal security tests.
# Usage: PGHOST=/path/to/socket PGPORT=5432 PGUSER=postgres supabase/tests/run-local.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="saarthi_hr_test_$$"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "create database $DB"
trap 'psql -q -d postgres -c "drop database if exists $DB" >/dev/null' EXIT
run() { psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$1" 2>&1 | grep -v -E 'NOTICE:  (relation|trigger|policy) .* (does not exist|already exists), skipping' || true; }
run supabase/tests/local_supabase_stub.sql
for f in supabase/migrations/*.sql; do echo "applying $f"; psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "FAILED: $f"; psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f"; exit 1; }; done
echo "re-applying the HR migration and everything after it (must be idempotent)"
# Later migrations replace functions of the HR migration, so they are re-applied in the same order.
for f in supabase/migrations/20261216120000_saarthi_hr_portal.sql supabase/migrations/20261228*.sql; do
  psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "FAILED to re-apply: $f"; psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f"; exit 1; }
done
for t in hr_portal_rls access_and_assessments; do
  psql -v ON_ERROR_STOP=1 -q -d "$DB" -qtA -f "supabase/tests/$t.test.sql" 2>&1 | grep -E "PASS|FAIL|ERROR|ALL PASSED" | sed "s/^psql:[^ ]* NOTICE:  //"
done

# Upgrade of a database that already holds data.
UP="saarthi_upgrade_test_$$"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "create database $UP"
trap 'for d in "$DB" "$UP"; do psql -q -d postgres -c "drop database if exists $d" >/dev/null; done' EXIT
up() { psql -v ON_ERROR_STOP=1 -q -d "$UP" --single-transaction -f "$1" >/dev/null 2>"$ERR" || return 1; }
ERR="$(mktemp)"
up supabase/tests/local_supabase_stub.sql
for f in supabase/migrations/20261214*.sql supabase/migrations/20261215*.sql supabase/migrations/20261216*.sql; do up "$f" || { echo "FAILED: $f"; cat "$ERR"; exit 1; }; done
up supabase/tests/upgrade_seed.sql || { echo "FAILED: upgrade_seed"; cat "$ERR"; exit 1; }
FIRST=supabase/migrations/20261228100000_saarthi_access_control.sql
if up "$FIRST" || ! grep -q SEPARATE_ADMIN_REQUIRED "$ERR"; then echo "FAIL: the first migration must stop while no separate administrator exists"; cat "$ERR"; exit 1; fi
echo "PASS: the first migration stops while the only administrator is a recruiter"
psql -v ON_ERROR_STOP=1 -q -d "$UP" >/dev/null <<'SQL'
insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-000000000005');
insert into snap.platform_admins select * from public.platform_admins where user_id = '00000000-0000-0000-0000-000000000005';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', false);
do $$ begin
  if not public.is_platform_admin() or jsonb_array_length(public.admin_list_companies()) <> 1 then raise exception 'replacement administrator does not work before the migrations'; end if;
end $$;
SQL
echo "PASS: the replacement administrator works before any migration"
for round in 1 2; do for f in supabase/migrations/20261228*.sql; do up "$f" || { echo "FAILED (round $round): $f"; cat "$ERR"; exit 1; }; done; done
psql -v ON_ERROR_STOP=1 -q -d "$UP" -qtA -f supabase/tests/upgrade.test.sql 2>&1 | grep -E "PASS|FAIL|ERROR|ALL PASSED" | sed "s/^psql:[^ ]* NOTICE:  //"
