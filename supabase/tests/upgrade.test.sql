-- LOCAL TEST ONLY. Runs after upgrade_seed.sql and the 20261228 migrations.
\set ON_ERROR_STOP 1
create schema if not exists tests;
create or replace function tests.check(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'ASSERTION FAILED: %', p_message; end if;
  raise notice 'PASS: %', p_message;
end $$;

-- Every old row of every table still has every old value, except the one other
-- student's application to a company listing.
do $$ declare t text; cols text; n int; begin
  for t in select tablename from pg_tables where schemaname = 'snap' and tablename <> 'auth_users' order by 1 loop
    select string_agg(quote_ident(column_name), ',') into cols from information_schema.columns where table_schema = 'snap' and table_name = t;
    execute format('select count(*) from (select %1$s from snap.%2$I except all select %1$s from public.%2$I) q', cols, t) into n;
    perform tests.check(n = case when t = 'applications' then 1 else 0 end, t || ': ' || n || ' existing rows changed');
  end loop;
end $$;
select tests.check(not exists (select * from snap.auth_users except select * from auth.users), 'no login account changed');

create temp table kept as select unnest(array['c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', '8e2d788a-0b59-4abe-8097-f32fa1c9ec95', '43752d07-c84a-4070-b68a-dc25190abdae']::uuid[]) id;
select tests.check((select count(*) from public.applications where opportunity_id like 'co-%' and user_id in (select id from kept)) = 5, 'the five kept applications exist');
select tests.check(not exists (
  select 1 from public.applications a join snap.applications s using (id) where a.user_id in (select id from kept)
     and (a.submitted_at is not null or a.submission is not null or a.updated_at <> s.updated_at or a.stage <> s.stage
          or a.eligibility_status <> s.eligibility_status or a.assessment_status <> s.assessment_status)),
  'kept applications: not submitted, no snapshot, same status and timestamps');
select tests.check((select submitted_at = created_at and submission ->> 'legacy' = 'true' from public.applications
  where user_id = '00000000-0000-0000-0000-000000000001' and opportunity_id like 'co-%'), 'another student''s application is carried over');

-- Recruiter view and administrators.
grant usage on schema tests to authenticated;
grant execute on all functions in schema tests to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', false) \g /dev/null
select tests.check(jsonb_array_length(public.hr_list_candidates()) = 1, 'recruiter sees only the carried-over application');
select tests.check(not public.is_platform_admin(), 'the recruiter no longer acts as administrator');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', false) \g /dev/null
select tests.check(public.is_platform_admin() and jsonb_array_length(public.admin_list_companies()) = 1, 'the replacement administrator can review companies');

-- A kept student can still submit; the recruiter then sees it with its earlier status.
select set_config('request.jwt.claim.sub', 'c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', false) \g /dev/null
select tests.check((public.submit_application('co-' || repeat('a', 32), '{"id":"x"}') ->> 'submittedAt') is not null, 'a kept student can submit later');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', false) \g /dev/null
select tests.check(jsonb_array_length(public.hr_list_candidates()) = 2, 'it then appears for the recruiter');
reset role;
select tests.check((select count(*) from public.platform_admins) = 2, 'no administrator row was removed');
do $$ begin raise notice 'Upgrade tests: ALL PASSED'; end $$;
