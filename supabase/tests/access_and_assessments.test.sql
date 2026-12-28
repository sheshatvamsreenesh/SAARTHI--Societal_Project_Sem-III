-- LOCAL TEST ONLY: runs after hr_portal_rls.test.sql in the same throwaway database.
-- Synthetic accounts only; no real or protected account is used.
\set ON_ERROR_STOP 1
\set QUIET 1
reset role;

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000a003', 'student.c@college.test', now(), '{"full_name":"Student Gamma"}'),
 ('00000000-0000-0000-0000-00000000a004', 'student.d@college.test', now(), '{"full_name":"Student Delta"}'),
 ('00000000-0000-0000-0000-00000000b006', 'hr.six@demo-corp.example', now(),
   '{"account_type":"hr","full_name":"Hr Six","company_name":"Demo Corp","company_website":"demo-corp.example","designation":"Lead","phone":"9000000006"}');
create temp table ctx (k text primary key, v text);
grant all on ctx to authenticated, anon;

-- 1. Administrator / recruiter separation ----------------------------------------
set role authenticated;
select tests.login('00000000-0000-0000-0000-00000000b006');
select public.hr_account_status();
select public.hr_submit_company_for_review('Software', 'Demo Corp is an invented company for tests.', 'Pune');
reset role;
-- Reproduces the reported problem: a recruiter who was listed as an administrator earlier.
alter table public.platform_admins disable trigger admin_recruiter_separation;
insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-00000000b006');
alter table public.platform_admins enable trigger admin_recruiter_separation;
set role authenticated;
select tests.check(not public.is_platform_admin(), 'a recruiter listed in platform_admins is not an administrator');
select tests.expect_error($$select public.admin_review_company(public.hr_my_company_id(), 'approved')$$, '%NOT_ADMIN%', 'a recruiter cannot approve their own company');
select tests.expect_error($$select public.admin_review_recruiter(auth.uid(), 'approved')$$, '%NOT_ADMIN%', 'a recruiter cannot approve their own membership');
select tests.expect_error($$select public.admin_list_companies()$$, '%NOT_ADMIN%', 'a recruiter cannot open the approvals list');
reset role;
select tests.expect_error($$insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-00000000b001')$$, '%RECRUITER_CANNOT_BE_ADMIN%', 'a recruiter can no longer be added as administrator');
select tests.expect_error($$insert into public.company_recruiters (user_id, company_id) select '00000000-0000-0000-0000-00000000c001', id from public.companies limit 1$$, '%ADMIN_CANNOT_BE_RECRUITER%', 'an administrator cannot join a company');
set role authenticated;
select tests.login('00000000-0000-0000-0000-00000000c001');
select tests.check(public.is_platform_admin(), 'the dedicated administrator keeps access');
select public.admin_review_company((x ->> 'id')::uuid, 'approved', '') from jsonb_array_elements(public.admin_list_companies()) x where x ->> 'emailDomain' = 'demo-corp.example';

-- 2. Demo marker, structured fields, India deadline --------------------------------
select tests.login('00000000-0000-0000-0000-00000000b006');
select tests.expect_error($$update public.companies set is_demo = true$$, '%permission denied%', 'a recruiter cannot change the demo marker');
insert into public.company_opportunities (id, company_id, title, description, mandatory_skills, status, application_deadline,
  pay_amount, pay_period, min_experience_years, max_experience_years, openings, duration_months)
values ('co-33333333333333333333333333333333', public.hr_my_company_id(), 'Data Scientist Intern', 'Analyse data.',
        '{Python,SQL,Probability,Pandas,Exploratory Data Analysis}', 'published', public.india_today(), '20,000', 'per month', 0, 1, 3, 6),
       ('co-44444444444444444444444444444444', public.hr_my_company_id(), 'Expired Role', 'Old.', '{Python}', 'published', public.india_today() - 1, '', '', null, null, null, null);
select tests.expect_error($$update public.company_opportunities set min_experience_years = 5, max_experience_years = 2 where id = 'co-33333333333333333333333333333333'$$, '%company_opportunities_details_check%', 'maximum experience below the minimum is rejected');
reset role;
update public.companies set is_demo = true where email_domain = 'demo-corp.example';
set role anon;
select tests.check(jsonb_array_length(public.public_company_opportunities()) = 1, 'a role is open on its deadline day and hidden the day after');
select tests.check((public.public_company_opportunities() -> 0 ->> 'isDemo')::boolean, 'the public listing carries the demo marker');
select tests.check((public.public_company_opportunities() -> 0 ->> 'openings')::int = 3, 'the public listing carries the number of openings');
reset role;
set role authenticated;

-- 3. 80% gate ------------------------------------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000a003');
select tests.expect_error($$select public.start_assessment('assess-ai-core', 'co-33333333333333333333333333333333')$$, '%RESUME_REQUIRED%', 'assessment needs a resume');
insert into public.resumes (id, user_id, storage_path, file_name, file_size, extracted_text, parsed, created_at)
values ('00000000-0000-0000-0000-0000000000a1', auth.uid(), '00000000-0000-0000-0000-00000000a003/1.pdf', 'v1.pdf', 1000, 'x', '{"education":[{"institution":"Test College"}]}', now() - interval '1 hour');
select tests.expect_error($$select public.start_assessment('assess-ai-core', 'co-33333333333333333333333333333333')$$, '%ELIGIBILITY_REQUIRED%', 'assessment needs an eligibility check');

create or replace function pg_temp.reqs(p_met int, p_degree text) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('requirement', s, 'category', 'skill', 'level', 'mandatory', 'blocking', n > p_met,
           'status', case when n <= p_met then 'Met' else 'Missing' end, 'assessmentTags', jsonb_build_array(s)))
         || jsonb_build_array(jsonb_build_object('requirement', 'B.Tech', 'category', 'education', 'level', 'mandatory', 'blocking', true, 'status', p_degree))
    from unnest(array['Python','SQL','Probability','Pandas','Exploratory Data Analysis']) with ordinality u(s, n) $$;
insert into public.eligibility_checks (user_id, resume_id, opportunity_id, opportunity, requirements, overall_status)
values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'co-33333333333333333333333333333333', '{}', pg_temp.reqs(3, 'Met'), 'not_eligible');
select tests.expect_error($$select public.start_assessment('assess-ai-core', 'co-33333333333333333333333333333333')$$, '%SKILL_MATCH_BELOW_THRESHOLD%', '3 of 5 skills (60%) is refused by the database');
select tests.expect_error($$select public.assessment_gate(auth.uid(), 'x')$$, '%permission denied%', 'the gate function is not callable by students');
update public.eligibility_checks set requirements = pg_temp.reqs(4, 'Missing');
select tests.expect_error($$select public.start_assessment('assess-ai-core', 'co-33333333333333333333333333333333')$$, '%QUALIFICATION_NOT_MET%', '80% skill match does not bypass a missing mandatory degree');
update public.eligibility_checks set requirements = pg_temp.reqs(4, 'Met');
insert into ctx select 'attempt', public.start_assessment('assess-ai-core', 'co-33333333333333333333333333333333')::text;
select tests.check(true, '4 of 5 skills (exactly 80%) may start');

-- 4. Job-relevant questions -------------------------------------------------------------
select tests.check(jsonb_array_length((select v::jsonb -> 'questions' from ctx where k = 'attempt')) = 15, 'five mandatory skills give 15 questions');
select tests.check((select bool_and(c = 3) and count(*) = 5 from (select q ->> 'skillTag', count(*) c from ctx, jsonb_array_elements(v::jsonb -> 'questions') q where k = 'attempt' group by 1) t), 'every mandatory skill gets 3 questions and no other skill is asked');
select tests.check((select count(distinct q ->> 'id') = 15 from ctx, jsonb_array_elements(v::jsonb -> 'questions') q where k = 'attempt'), 'no question is repeated');
select tests.check((select bool_and(kinds > 1) from (select count(distinct (q ->> 'type') = 'Core Concept') kinds from ctx, jsonb_array_elements(v::jsonb -> 'questions') q where k = 'attempt' group by q ->> 'skillTag') t), 'each skill mixes concept and applied questions');
select tests.check((select not bool_or(q ? 'correctIndex' or q ? 'correct_index' or q ? 'explanation') from ctx, jsonb_array_elements(v::jsonb -> 'questions') q where k = 'attempt'), 'no answer key is returned');
select tests.check((public.start_assessment('assess-ai-core', 'co-33333333333333333333333333333333') ->> 'attemptId') = (select v::jsonb ->> 'attemptId' from ctx where k = 'attempt'), 'an interrupted attempt is resumed, not restarted');
select tests.check(jsonb_array_length(public.start_assessment('assess-sales-core') -> 'questions') = 5, 'practice without a job keeps the 5-question format');

-- 5. Fullscreen events ----------------------------------------------------------------------
select tests.check((public.record_assessment_event((select (v::jsonb ->> 'attemptId')::uuid from ctx where k = 'attempt'), 'fullscreen_exit') ->> 'violationCount')::int = 1, 'first interruption is recorded');
select tests.check((public.record_assessment_event((select (v::jsonb ->> 'attemptId')::uuid from ctx where k = 'attempt'), 'tab_hidden') ->> 'violationCount')::int = 1, 'events of the same interruption count once');
select tests.expect_error($$update public.assessment_attempts set violation_count = 0$$, '%permission denied%', 'a student cannot reset the violation count');
reset role;
update public.assessment_attempts set violation_count = 2, proctor_events = '[{"type":"tab_hidden","at":"2020-01-01T00:00:00Z"}]' where id = (select (v::jsonb ->> 'attemptId')::uuid from ctx where k = 'attempt');
set role authenticated;
select tests.check((public.record_assessment_event((select (v::jsonb ->> 'attemptId')::uuid from ctx where k = 'attempt'), 'fullscreen_exit') ->> 'closed')::boolean, 'the third interruption closes the attempt');
select tests.check((public.submit_assessment((select (v::jsonb ->> 'attemptId')::uuid from ctx where k = 'attempt'), '{}') ->> 'autoSubmitted')::boolean, 'the closed attempt can still be submitted and is marked auto-submitted');
select tests.check((select count(*) from public.applications) = 0, 'checking eligibility and taking the assessment create no application');

-- 6. Explicit submission and frozen record ----------------------------------------------------
select tests.expect_error($$insert into public.applications (user_id, opportunity_id, opportunity, submitted_at) values (auth.uid(), 'opp-x', '{}', now())$$, '%permission denied%', 'a student cannot write submitted_at directly');
insert into public.applications (user_id, opportunity_id, opportunity) values (auth.uid(), 'co-33333333333333333333333333333333', '{}');
select tests.login('00000000-0000-0000-0000-00000000b006');
select tests.check(jsonb_array_length(public.hr_list_candidates()) = 0, 'an unsubmitted application is invisible to the recruiter');
select tests.login('00000000-0000-0000-0000-00000000a003');
insert into ctx select 'app', public.submit_application('co-33333333333333333333333333333333', '{"title":"Data Scientist Intern"}', 'assess-ai-core') ->> 'id';
select tests.expect_error($$select public.submit_application('co-33333333333333333333333333333333', '{}')$$, '%ALREADY_SUBMITTED%', 'an application cannot be submitted twice');
select tests.expect_error($$select public.submit_application('co-44444444444444444444444444444444', '{}')$$, '%ELIGIBILITY_REQUIRED%', 'submission needs an eligibility result');
insert into public.eligibility_checks (user_id, resume_id, opportunity_id, opportunity, requirements, overall_status)
values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'co-44444444444444444444444444444444', '{}', '[]', 'eligible');
select tests.expect_error($$select public.submit_application('co-44444444444444444444444444444444', '{}')$$, '%OPPORTUNITY_NOT_OPEN%', 'an expired role refuses new applications');
update public.applications set eligibility_status = 'Meets Baseline Eligibility' where submitted_at is not null;
delete from public.applications where submitted_at is not null;
select tests.check((select eligibility_status = 'Not Eligible' from public.applications where submitted_at is not null), 'a submitted application cannot be edited or deleted by the student');
-- New resume + changed check + deleted old resume: the submitted record must not change.
insert into public.resumes (id, user_id, storage_path, file_name, file_size, extracted_text, parsed)
values ('00000000-0000-0000-0000-0000000000a2', auth.uid(), '00000000-0000-0000-0000-00000000a003/2.pdf', 'v2.pdf', 1000, 'y', '{}');
select tests.expect_error($$select public.start_assessment('assess-ai-core', 'co-33333333333333333333333333333333')$$, '%ELIGIBILITY_REQUIRED%', 'a check made with an older resume does not open the assessment');
delete from public.resumes where id = '00000000-0000-0000-0000-0000000000a1';
select tests.login('00000000-0000-0000-0000-00000000b006');
select tests.check((public.hr_candidate_detail((select v::uuid from ctx where k = 'app')) -> 'resume' ->> 'fileName') = 'v1.pdf', 'the recruiter still sees the resume version that was submitted');
select tests.check((public.hr_candidate_detail((select v::uuid from ctx where k = 'app')) -> 'eligibility' ->> 'overall') = 'not_eligible', 'the submitted eligibility result is preserved');
select tests.check((select x ->> 'candidateEmail' = 'student.c@college.test' and x ->> 'institution' = 'Test College'
                      and (x ->> 'assessmentAttemptNumber')::int = 1 and x ->> 'assessmentDurationSeconds' is not null and x ->> 'assessmentSubmittedAt' is not null
                      from jsonb_array_elements(public.hr_list_candidates()) x), 'candidate rows carry email, college, attempt number, time taken and date');

-- 7. Interview details -----------------------------------------------------------------------------
select tests.expect_error($$select public.hr_set_application_review((select v::uuid from ctx where k = 'app'), 'Interview Scheduled', '')$$, '%INTERVIEW_DETAILS_REQUIRED%', 'an interview needs a date, time and place');
select tests.expect_error($$select public.hr_set_application_review((select v::uuid from ctx where k = 'app'), 'Interview Scheduled', '', now() + interval '1 day', 'javascript:alert(1)')$$, '%INTERVIEW_LINK_INVALID%', 'only http(s) meeting links are accepted');
select tests.expect_error($$select public.hr_set_application_review((select v::uuid from ctx where k = 'app'), 'Interview Scheduled', '', now() - interval '1 day', '', 'Office')$$, '%INTERVIEW_IN_PAST%', 'an interview cannot be scheduled in the past');
select public.hr_set_application_review((select v::uuid from ctx where k = 'app'), 'Interview Scheduled', 'PRIVATE NOTE', now() + interval '1 day', 'https://meet.example/abc', '');
select tests.login('00000000-0000-0000-0000-00000000a003');
select tests.check((public.my_application_updates() -> 0 ->> 'interviewLink') = 'https://meet.example/abc', 'the student sees the interview details');
select tests.check(public.my_application_updates()::text !~ 'PRIVATE NOTE', 'the student never receives the recruiter notes');
select tests.login('00000000-0000-0000-0000-00000000a004');
select tests.check(public.my_application_updates() = '[]'::jsonb, 'another student sees none of it');

-- 8. Roles and trial ----------------------------------------------------------------------------------
select tests.login('00000000-0000-0000-0000-00000000b006');
select tests.expect_error($$select public.start_assessment('assess-ai-core')$$, '%NOT_STUDENT_ACCOUNT%', 'an HR account cannot take assessments');
select tests.expect_error($$select public.submit_application('opp-x', '{}')$$, '%NOT_STUDENT_ACCOUNT%', 'an HR account cannot apply');
reset role;
select tests.check((select plan = 'free' and trial_started_at is null and trial_ends_at is null from public.profiles where id = '00000000-0000-0000-0000-00000000a004'), 'a new account is Free with no trial');
select tests.check((select trial_started_at is null from public.profiles where id = '00000000-0000-0000-0000-00000000a003'), 'using the site does not start a trial');
select tests.check((select min(c) >= 3 from (select count(*) c from public.assessment_questions group by skill_tag) t), 'every skill in the bank has at least 3 questions');
\echo 'Access, application and assessment database tests: ALL PASSED'
