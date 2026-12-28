-- LOCAL TEST ONLY. Data as it exists before the 20261228 migrations. Every email is
-- synthetic. The ...bfd, ...c95 and ...dae ids are the ones migration 20261228120000 leaves out.
\set ON_ERROR_STOP 1
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
 ('c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', 'kept.one@college.test', now(), '{"full_name":"Kept One"}'),
 ('8e2d788a-0b59-4abe-8097-f32fa1c9ec95', 'kept.two@college.test', now(), '{"full_name":"Kept Two"}'),
 ('43752d07-c84a-4070-b68a-dc25190abdae', 'kept.three@college.test', now(), '{"full_name":"Kept Three"}'),
 ('00000000-0000-0000-0000-000000000001', 'other@college.test', now(), '{"full_name":"Other"}'),
 ('00000000-0000-0000-0000-000000000004', 'hr@old.example', now(), '{"account_type":"hr","full_name":"Recruiter"}'),
 ('00000000-0000-0000-0000-000000000005', 'new.admin@old.test', now(), '{"full_name":"New Admin"}');
update public.profiles set plan = 'premium' where id = '8e2d788a-0b59-4abe-8097-f32fa1c9ec95';
update public.profiles set trial_started_at = now() - interval '2 days', trial_ends_at = now() + interval '5 days'
 where id = '43752d07-c84a-4070-b68a-dc25190abdae';
insert into public.companies (id, name, website, website_domain, email_domain, status)
 values ('c0000000-0000-0000-0000-000000000001', 'Old Company', 'https://old.example', 'old.example', 'old.example', 'approved');
insert into public.company_recruiters (user_id, company_id, status, role)
 values ('00000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000001', 'approved', 'owner');
-- As in production: the only administrator is also a recruiter.
insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-000000000004');
insert into public.company_opportunities (id, company_id, title, status, mandatory_skills, published_at)
 select 'co-' || repeat(c, 32), 'c0000000-0000-0000-0000-000000000001', 'Role ' || c, 'published', '{Python}', now()
   from unnest(array['a', 'b', 'c']) c;
insert into public.resumes (user_id, storage_path, file_name, file_size, parsed)
 select id, id || '/r.pdf', 'r.pdf', 1000, '{"skills":[]}' from auth.users
  where id not in ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005');
insert into public.eligibility_checks (user_id, resume_id, opportunity_id, opportunity, overall_status)
 select user_id, id, 'co-' || repeat('a', 32), '{"id":"x"}', 'eligible' from public.resumes;
-- Two, three and one applications to company listings, plus other listings.
insert into public.applications (user_id, opportunity_id, opportunity, assessment_module_id, stage, created_at, updated_at)
 select u::uuid, 'co-' || repeat(c, 32), '{"id":"x"}', 'assess-data-core', 'Resume Matched', now() - interval '9 days', now() - interval '8 days'
   from (values ('c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', 'a'), ('c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', 'b'),
                ('8e2d788a-0b59-4abe-8097-f32fa1c9ec95', 'a'), ('8e2d788a-0b59-4abe-8097-f32fa1c9ec95', 'b'), ('8e2d788a-0b59-4abe-8097-f32fa1c9ec95', 'c'),
                ('00000000-0000-0000-0000-000000000001', 'a')) v(u, c);
insert into public.applications (user_id, opportunity_id, opportunity) select user_id, 'opp-1', '{"id":"opp-1"}' from public.resumes;
insert into public.application_reviews (application_id, company_id, opportunity_id, status, notes)
 select id, 'c0000000-0000-0000-0000-000000000001', opportunity_id, 'Shortlisted', 'note'
   from public.applications where opportunity_id = 'co-' || repeat('a', 32);
insert into public.assessment_attempts (user_id, module_id, status, question_ids, option_orders, score, total, percentage, skill_results, started_at, expires_at, submitted_at)
 select user_id, 'assess-data-core', 'submitted', '{q}', '{}', 3, 5, 60, '{}', now() - interval '10 min', now(), now() - interval '1 min' from public.resumes;

create schema snap;
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create table snap.%I as select * from public.%I', t, t);
  end loop;
end $$;
create table snap.auth_users as select * from auth.users;
