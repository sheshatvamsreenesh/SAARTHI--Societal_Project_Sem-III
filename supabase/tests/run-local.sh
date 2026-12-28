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
