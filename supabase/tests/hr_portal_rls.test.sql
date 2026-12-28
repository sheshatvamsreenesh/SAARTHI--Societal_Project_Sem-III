-- LOCAL TEST ONLY: security / RLS tests for the HR portal migration.
-- Run with scripts/test-hr-db.sh against a throwaway local PostgreSQL that has
-- local_supabase_stub.sql and every migration applied. All accounts below are
-- synthetic (example.* / test domains); no real or protected account is used.
\set ON_ERROR_STOP 1
\set QUIET 1

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false)
$$;
create or replace function tests.check(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'ASSERTION FAILED: %', p_message; end if;
  raise notice 'PASS: %', p_message;
end $$;
create or replace function tests.expect_error(p_sql text, p_like text, p_message text) returns void language plpgsql as $$
declare v_ok boolean := false;
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm like p_like then v_ok := true;
    else raise exception 'ASSERTION FAILED: % (unexpected error: %)', p_message, sqlerrm;
    end if;
  end;
  if not v_ok then raise exception 'ASSERTION FAILED: % (statement succeeded: %)', p_message, p_sql; end if;
  raise notice 'PASS: %', p_message;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- Synthetic accounts --------------------------------------------------------
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000a001', 'student.a@college.test', now(), '{"full_name":"Student Alpha"}'),
 ('00000000-0000-0000-0000-00000000a002', 'student.b@college.test', now(), '{"full_name":"Student Beta"}'),
 ('00000000-0000-0000-0000-00000000b001', 'hr.one@acme.example', now(),
   '{"account_type":"hr","full_name":"Hr One","company_name":"Acme Example","company_website":"https://www.acme.example/careers","designation":"Talent Lead","phone":"9000000001"}'),
 ('00000000-0000-0000-0000-00000000b002', 'hr.two@globex.example', now(),
   '{"account_type":"hr","full_name":"Hr Two","company_name":"Globex","company_website":"globex-corp.example","designation":"Recruiter","phone":"9000000002"}'),
 ('00000000-0000-0000-0000-00000000b003', 'hr.three@acme.example', now(),
   '{"account_type":"hr","full_name":"Hr Three","company_name":"Acme Example","company_website":"acme.example","designation":"Recruiter","phone":"9000000003"}'),
 ('00000000-0000-0000-0000-00000000b004', 'someone@gmail.com', now(),
   '{"account_type":"hr","full_name":"Public Mail","company_name":"Fake Co","company_website":"fake.example"}'),
 ('00000000-0000-0000-0000-00000000b005', 'hr.unverified@initech.example', null,
   '{"account_type":"hr","full_name":"Not Verified","company_name":"Initech","company_website":"initech.example"}'),
 ('00000000-0000-0000-0000-00000000c001', 'admin@saarthi-admin.test', now(), '{}');
insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-00000000c001');

set role authenticated;

-- 1. Registration rules ------------------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000b004');
select tests.expect_error('select public.hr_account_status()', '%PUBLIC_EMAIL_DOMAIN%', 'public email provider HR account is rejected');
select tests.login('00000000-0000-0000-0000-00000000b005');
select tests.expect_error('select public.hr_account_status()', '%EMAIL_NOT_VERIFIED%', 'unverified email cannot create a company');
select tests.login('00000000-0000-0000-0000-00000000a001');
select tests.expect_error('select public.hr_account_status()', '%NOT_HR_ACCOUNT%', 'student account cannot become HR through the bootstrap');

select tests.login('00000000-0000-0000-0000-00000000b001');
select tests.check((public.hr_account_status() -> 'company' ->> 'status') = 'email_verified', 'verified HR creates company in email_verified state');
select tests.check((public.hr_account_status() -> 'company' ->> 'domainMatch')::boolean, 'acme.example email matches www.acme.example website');
select tests.check((public.hr_account_status() -> 'membership' ->> 'status') = 'pending', 'new recruiter membership is pending');
select tests.check(not (public.hr_account_status() ->> 'approved')::boolean, 'new HR account is not approved');

select tests.login('00000000-0000-0000-0000-00000000b002');
select tests.check(not (public.hr_account_status() -> 'company' ->> 'domainMatch')::boolean, 'domain mismatch (globex.example vs globex-corp.example) is flagged');

-- 2. No self-approval ----------------------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000b001');
select tests.expect_error($$update public.companies set status = 'approved'$$, '%permission denied%', 'HR cannot set company status directly');
select tests.expect_error($$update public.company_recruiters set status = 'approved'$$, '%permission denied%', 'HR cannot approve own membership');
select tests.expect_error($$insert into public.platform_admins values (auth.uid())$$, '%permission denied%', 'HR cannot make itself an admin');
select tests.expect_error($$select public.admin_review_company(public.hr_my_company_id(), 'approved')$$, '%NOT_ADMIN%', 'HR cannot call the admin approval function');
select tests.expect_error($$select public.admin_list_companies()$$, '%NOT_ADMIN%', 'HR cannot list companies for review');

-- 3. Unapproved company cannot publish or see candidates ----------------------
select tests.expect_error($$insert into public.company_opportunities (company_id, title, status) values (public.hr_my_company_id(), 'Backend Intern', 'published')$$,
  '%row-level security%', 'unapproved company cannot create/publish opportunities');
select tests.expect_error('select public.hr_list_candidates()', '%HR_NOT_APPROVED%', 'unapproved company cannot list candidates');
select tests.check(public.hr_submit_company_for_review('Software', 'Acme builds example software for testing purposes.', 'Pune') = 'under_review', 'owner submits company for review');

-- 4. Admin approval -------------------------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000c001');
select tests.check(jsonb_array_length(public.admin_list_companies()) = 2, 'admin sees both registered companies');
select public.admin_review_company((x ->> 'id')::uuid, 'approved', 'Verified by phone') from jsonb_array_elements(public.admin_list_companies()) x where x ->> 'emailDomain' = 'acme.example';
select public.admin_review_company((x ->> 'id')::uuid, 'approved', '') from jsonb_array_elements(public.admin_list_companies()) x where x ->> 'emailDomain' = 'globex.example';

-- Second Acme recruiter joins the approved company but stays pending.
select tests.login('00000000-0000-0000-0000-00000000b003');
select tests.check((public.hr_account_status() -> 'membership' ->> 'role') = 'recruiter', 'second recruiter joins existing company as recruiter');
select tests.expect_error('select public.hr_list_candidates()', '%HR_NOT_APPROVED%', 'pending recruiter of an approved company cannot list candidates');

-- 5. Approved company publishes ------------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000b001');
select tests.check((public.hr_account_status() ->> 'approved')::boolean, 'approved company + owner membership is approved');
insert into public.company_opportunities (id, company_id, title, description, mandatory_skills, preferred_skills, qualification, location, employment_type, status)
values ('co-11111111111111111111111111111111', public.hr_my_company_id(), 'Backend Developer Intern', 'Build APIs.', '{Python,SQL}', '{Docker}', 'B.Tech in Computer Science', 'Pune', 'Internship', 'draft');
insert into public.company_opportunities (id, company_id, title, status)
values ('co-22222222222222222222222222222222', public.hr_my_company_id(), 'Old Closed Role', 'closed');
select tests.check(jsonb_array_length(public.public_company_opportunities()) = 0, 'drafts and closed roles are not public');
update public.company_opportunities set status = 'published' where id = 'co-11111111111111111111111111111111';
select tests.check((select published_at is not null from public.company_opportunities where id = 'co-11111111111111111111111111111111'), 'publishing sets published_at');
reset role;
set role anon;
select tests.check(jsonb_array_length(public.public_company_opportunities()) = 1, 'published opportunity is visible to the public listing');
select tests.check((public.public_company_opportunities('co-11111111111111111111111111111111') -> 0 ->> 'companyName') = 'Acme Example', 'public listing carries the company name');
select tests.expect_error('select * from public.company_opportunities', '%permission denied%', 'anon cannot read the opportunities table directly');
select tests.expect_error('select * from public.companies', '%permission denied%', 'anon cannot read companies');
reset role;
set role authenticated;

-- Other company cannot modify Acme opportunities.
select tests.login('00000000-0000-0000-0000-00000000b002');
update public.company_opportunities set title = 'Hijacked' where id = 'co-11111111111111111111111111111111';
select tests.check((select title from public.company_opportunities where id = 'co-11111111111111111111111111111111') is null, 'other company cannot see Acme opportunity rows');
select tests.expect_error($$insert into public.company_opportunities (company_id, title) select id, 'Fake' from (select '00000000-0000-0000-0000-000000000000'::uuid id) x$$,
  '%row-level security%', 'HR cannot create an opportunity for another company');
reset role;
select tests.check((select title from public.company_opportunities where id = 'co-11111111111111111111111111111111') = 'Backend Developer Intern', 'Acme opportunity was not modified by another company');
set role authenticated;

-- 6. Student applies; existing student functionality keeps working --------------
select tests.login('00000000-0000-0000-0000-00000000a001');
insert into public.resumes (id, user_id, storage_path, file_name, file_size, extracted_text, parsed)
values ('00000000-0000-0000-0000-0000000000f1', auth.uid(), '00000000-0000-0000-0000-00000000a001/cv.pdf', 'cv.pdf', 1000, 'Python SQL',
        '{"skills":[{"skill":"Python","evidence":"Python, SQL"}],"projects":["Built a Python API"],"experience":[],"education":[]}');
insert into public.applications (id, user_id, opportunity_id, opportunity, assessment_module_id)
values ('00000000-0000-0000-0000-0000000000e1', auth.uid(), 'co-11111111111111111111111111111111', '{"title":"Backend Developer Intern"}', 'assess-backend-core');
insert into public.eligibility_checks (user_id, resume_id, opportunity_id, opportunity, requirements, overall_status, met_count, missing_count)
values (auth.uid(), '00000000-0000-0000-0000-0000000000f1', 'co-11111111111111111111111111111111', '{}',
        '[{"requirement":"Python","category":"skill","level":"mandatory","status":"Met","blocking":false,"assessmentTags":["Python"]},
          {"requirement":"SQL","category":"skill","level":"mandatory","status":"Met","blocking":false,"assessmentTags":["SQL"]}]', 'partially_eligible', 2, 1);
update public.applications set eligibility_status = 'Partially Eligible' where id = '00000000-0000-0000-0000-0000000000e1';
-- Existing assessment flow (server-scored) still works for students.
select tests.check(jsonb_array_length(public.start_assessment('assess-backend-core', 'co-11111111111111111111111111111111') -> 'questions') > 0, 'student can still start an assessment');
select tests.check((public.submit_assessment((select id from public.assessment_attempts where status = 'in_progress' limit 1), '{}'::jsonb) ->> 'total')::int > 0, 'student can still submit an assessment');
select tests.check((select assessment_status from public.applications where id = '00000000-0000-0000-0000-0000000000e1') = 'Completed', 'assessment completion still updates the student application');
select tests.check((public.submit_application('co-11111111111111111111111111111111', '{"title":"Backend Developer Intern"}', 'assess-backend-core') ->> 'submittedAt') is not null, 'student submits the application explicitly');
select tests.check(public.start_premium_trial() is not null, 'Free -> 3-day Premium trial still works');
select tests.check((select trial_ends_at > now() from public.profiles where id = auth.uid()), 'trial end time is recorded on the student profile as before');
select tests.check((select count(*) from public.application_reviews) = 0, 'student cannot read recruitment reviews');
select tests.check((select count(*) from public.company_opportunities) = 0, 'student cannot read the HR opportunities table directly');
select tests.expect_error('select public.hr_list_candidates()', '%HR_NOT_APPROVED%', 'student cannot list candidates');

select tests.expect_error($$insert into public.applications (user_id, opportunity_id, opportunity) values (auth.uid(), 'co-22222222222222222222222222222222', '{}')$$,
  '%OPPORTUNITY_NOT_OPEN%', 'student cannot apply to a closed company opportunity');
select tests.expect_error($$insert into public.applications (user_id, opportunity_id, opportunity) values (auth.uid(), 'co-99999999999999999999999999999999', '{}')$$,
  '%OPPORTUNITY_NOT_OPEN%', 'student cannot apply to a non-existent company opportunity');
insert into public.applications (user_id, opportunity_id, opportunity) values (auth.uid(), 'opp-sample-role', '{}');
select tests.check(true, 'sample/Jooble applications are unaffected by the guard');
select tests.expect_error($$update public.applications set opportunity_id = 'co-22222222222222222222222222222222' where opportunity_id = 'opp-sample-role'$$,
  '%OPPORTUNITY_NOT_OPEN%', 'student cannot move an application onto a closed opportunity');

-- Student B: resume but no application to Acme.
select tests.login('00000000-0000-0000-0000-00000000a002');
insert into public.resumes (id, user_id, storage_path, file_name, file_size, extracted_text, parsed)
values ('00000000-0000-0000-0000-0000000000f2', auth.uid(), '00000000-0000-0000-0000-00000000a002/cv.pdf', 'cv.pdf', 1000, 'Java', '{"skills":[]}');
select tests.check((select count(*) from public.resumes) = 1, 'student sees only own resume');
select tests.check((select count(*) from public.applications) = 0, 'student cannot see another student''s application');

-- 7. Company-scoped candidate access ---------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000b001');
select tests.check((select created_by from public.company_opportunities where id = 'co-11111111111111111111111111111111') = auth.uid(), 'created_by is set from the session, not the client');
select tests.check(jsonb_array_length(public.hr_list_candidates()) = 1, 'Acme sees exactly its one applicant');
select tests.check((public.hr_list_candidates() -> 0 ->> 'candidateName') = 'Student Alpha', 'applicant name is shown to the owning company');
select tests.check((public.hr_list_candidates() -> 0 ->> 'assessmentTotal') is not null, 'assessment score is included when completed');
select tests.check((public.hr_candidate_detail('00000000-0000-0000-0000-0000000000e1') -> 'resume' ->> 'fileName') = 'cv.pdf', 'owning company sees the resume used for this opportunity');
select tests.check((public.hr_candidate_detail('00000000-0000-0000-0000-0000000000e1') -> 'eligibility' ->> 'overall') = 'partially_eligible', 'owning company sees the automated eligibility result');
select tests.check((select count(*) from public.resumes) = 0, 'HR cannot read any resume rows directly');
select tests.check((select count(*) from public.applications) = 0, 'HR cannot read application rows directly');
select tests.check((select count(*) from public.profiles where id <> auth.uid()) = 0, 'HR cannot browse student profiles');
select tests.check((select count(*) from public.eligibility_checks) = 0, 'HR cannot read eligibility rows directly');

select tests.login('00000000-0000-0000-0000-00000000b002');
select tests.check(jsonb_array_length(public.hr_list_candidates()) = 0, 'other company sees none of Acme''s applicants');
select tests.expect_error($$select public.hr_candidate_detail('00000000-0000-0000-0000-0000000000e1')$$, '%APPLICATION_NOT_FOUND%', 'other company cannot open Acme applicant detail');
select tests.expect_error($$select public.hr_set_application_review('00000000-0000-0000-0000-0000000000e1', 'Rejected', 'x')$$, '%APPLICATION_NOT_FOUND%', 'other company cannot change Acme applicant status');

-- 8. Recruitment status does not overwrite eligibility ---------------------------
select tests.login('00000000-0000-0000-0000-00000000b001');
select tests.check((public.hr_set_application_review('00000000-0000-0000-0000-0000000000e1', 'Shortlisted', 'Strong SQL') ->> 'status') = 'Shortlisted', 'owning company sets recruitment status');
select tests.expect_error($$select public.hr_set_application_review('00000000-0000-0000-0000-0000000000e1', 'Hired!!', '')$$, '%INVALID_STATUS%', 'unknown recruitment status is rejected');
reset role;
select tests.check((select eligibility_status from public.applications where id = '00000000-0000-0000-0000-0000000000e1') = 'Partially Eligible', 'HR decision did not change application eligibility');
select tests.check((select overall_status from public.eligibility_checks where opportunity_id = 'co-11111111111111111111111111111111') = 'partially_eligible', 'HR decision did not change the eligibility check');
set role authenticated;
select tests.login('00000000-0000-0000-0000-00000000a001');
select tests.check((select count(*) from public.application_reviews) = 0, 'student still cannot read internal notes');

-- 9. Rejection removes access -----------------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000c001');
select public.admin_review_company((x ->> 'id')::uuid, 'rejected', 'Could not verify') from jsonb_array_elements(public.admin_list_companies()) x where x ->> 'emailDomain' = 'acme.example';
select tests.login('00000000-0000-0000-0000-00000000b001');
select tests.expect_error('select public.hr_list_candidates()', '%HR_NOT_APPROVED%', 'rejected company loses candidate access');
select tests.check((select count(*) from public.company_opportunities) = 0, 'rejected company cannot read its opportunities');
select tests.login('00000000-0000-0000-0000-00000000a002');
select tests.expect_error($$insert into public.applications (user_id, opportunity_id, opportunity) values (auth.uid(), 'co-11111111111111111111111111111111', '{}')$$,
  '%OPPORTUNITY_NOT_OPEN%', 'student cannot apply to a rejected company''s opportunity');
reset role;
set role anon;
select tests.check(jsonb_array_length(public.public_company_opportunities()) = 0, 'rejected company''s opportunities disappear from the public listing');
reset role;
\echo 'HR portal database tests: ALL PASSED'
