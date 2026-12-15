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
echo "re-applying HR migration (must be idempotent)"
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/migrations/20261216120000_saarthi_hr_portal.sql >/dev/null 2>&1
psql -v ON_ERROR_STOP=1 -q -d "$DB" -qtA -f supabase/tests/hr_portal_rls.test.sql 2>&1 | grep -E "PASS|FAIL|ERROR|ALL PASSED" | sed "s/^psql:[^ ]* NOTICE:  //"
exit "${PIPESTATUS[0]}"
