-- SAARTHI: explicit application submission, frozen submission records, interview
-- details and richer candidate rows.
--
-- Run in the Supabase SQL Editor after 20261228110000_saarthi_assessment_integrity.sql.
--
-- Why it is needed
-- * A row in applications was created by merely opening a role or checking
--   eligibility, and every such row was shown to the recruiter as an application.
-- * The recruiter saw the student's latest data, not what was submitted.
-- * "Interview Scheduled" had no date, time or place, and students could not see
--   their recruitment status.
--
-- What changes for existing data and access (not purely additive, nothing is deleted):
-- * One UPDATE fills the new columns (submitted_at, submission) of existing
--   applications to company listings, so no recruiter loses a candidate; they are
--   marked "legacy": true, and updated_at moves to the time of the migration.
--   Three accounts chosen by the project owner are left out (section 3): their
--   applications keep every value and stay unsubmitted, so recruiters see them
--   only after the student presses Submit Application.
-- * On public.applications only, the policies "update own" and "delete own" are
--   replaced (a submitted application can no longer be edited or deleted by the
--   student) and table-wide INSERT/UPDATE becomes a list of columns.
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. Submission marker and frozen record
-- ---------------------------------------------------------------------------
alter table public.applications
  add column if not exists submitted_at timestamptz,
  add column if not exists submission jsonb;
create index if not exists applications_submitted_idx on public.applications (opportunity_id, submitted_at desc)
  where submitted_at is not null;

-- Students keep writing the columns they could write before, but only
-- submit_application() can set submitted_at / submission.
revoke insert, update on public.applications from authenticated;
grant insert (id, user_id, opportunity_id, opportunity, assessment_module_id, stage, eligibility_status, assessment_status)
  on public.applications to authenticated;
grant update (opportunity_id, opportunity, assessment_module_id, stage, eligibility_status, assessment_status)
  on public.applications to authenticated;

-- A submitted application is a record the employer relies on: the student can no
-- longer edit or delete it directly (unsubmitted rows are unaffected).
drop policy if exists "applications: update own" on public.applications;
create policy "applications: update own" on public.applications
  for update to authenticated
  using ((select auth.uid()) = user_id and submitted_at is null)
  with check ((select auth.uid()) = user_id and submitted_at is null);
drop policy if exists "applications: delete own" on public.applications;
create policy "applications: delete own" on public.applications
  for delete to authenticated using ((select auth.uid()) = user_id and submitted_at is null);

-- Company listings: open means published, approved company, deadline not passed in India.
create or replace function public.applications_company_opportunity_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.opportunity_id like 'co-%' and (
       tg_op = 'INSERT'
       or new.opportunity_id is distinct from old.opportunity_id
       or (new.submitted_at is not null and old.submitted_at is null and not coalesce((new.submission ->> 'legacy')::boolean, false))
     ) then
    if not exists (
      select 1 from public.company_opportunities o
        join public.companies c on c.id = o.company_id
       where o.id = new.opportunity_id and o.status = 'published' and c.status = 'approved'
         and (o.application_deadline is null or o.application_deadline >= public.india_today())
    ) then
      raise exception 'OPPORTUNITY_NOT_OPEN' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists applications_company_opportunity_guard on public.applications;
create trigger applications_company_opportunity_guard
  before insert or update of opportunity_id, submitted_at on public.applications
  for each row execute function public.applications_company_opportunity_guard();

-- One submitted attempt as shown to the recruiter. attemptNumber counts the
-- student's submitted attempts of the same assessment up to this one.
create or replace function public.assessment_attempt_summary(p_attempt public.assessment_attempts)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'attemptId', p_attempt.id, 'moduleId', p_attempt.module_id,
    'moduleTitle', (select m.title from public.assessment_modules m where m.id = p_attempt.module_id),
    'score', p_attempt.score, 'total', p_attempt.total, 'percentage', p_attempt.percentage,
    'skillResults', p_attempt.skill_results, 'autoSubmitted', p_attempt.auto_submitted,
    'startedAt', p_attempt.started_at, 'submittedAt', p_attempt.submitted_at,
    'durationSeconds', greatest(0, floor(extract(epoch from (p_attempt.submitted_at - p_attempt.started_at))))::int,
    'violationCount', p_attempt.violation_count,
    'attemptNumber', (select count(*) from public.assessment_attempts x
                       where x.user_id = p_attempt.user_id and x.module_id = p_attempt.module_id
                         and x.status = 'submitted' and x.submitted_at <= p_attempt.submitted_at)
  )
$$;

create or replace function public.eligibility_snapshot(p_check public.eligibility_checks)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when p_check.id is null then null else jsonb_build_object(
    'overall', p_check.overall_status, 'requirements', p_check.requirements, 'metCount', p_check.met_count,
    'missingCount', p_check.missing_count, 'unclearCount', p_check.unclear_count,
    'clarifications', p_check.clarifications, 'checkedAt', p_check.updated_at
  ) end
$$;

-- ---------------------------------------------------------------------------
-- 2. submit_application: called only after the student confirms
-- ---------------------------------------------------------------------------
create or replace function public.submit_application(
  p_opportunity_id text,
  p_opportunity jsonb,
  p_module_id text default null,
  p_parsed jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_company boolean := p_opportunity_id like 'co-%';
  v_resume public.resumes%rowtype;
  v_check public.eligibility_checks%rowtype;
  v_attempt public.assessment_attempts%rowtype;
  v_app public.applications%rowtype;
  v_status text := 'Pending Resume';
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if not public.is_student_account(v_uid) then
    raise exception 'NOT_STUDENT_ACCOUNT' using errcode = '42501';
  end if;
  if coalesce(p_opportunity_id, '') = '' or char_length(p_opportunity_id) > 120 or jsonb_typeof(p_opportunity) is distinct from 'object' then
    raise exception 'INVALID_OPPORTUNITY' using errcode = '22023';
  end if;

  select * into v_app from public.applications where user_id = v_uid and opportunity_id = p_opportunity_id for update;
  if found and v_app.submitted_at is not null then
    raise exception 'ALREADY_SUBMITTED' using errcode = 'P0001';
  end if;

  select * into v_resume from public.resumes where user_id = v_uid order by created_at desc, id desc limit 1;
  if v_resume.id is not null then
    select * into v_check from public.eligibility_checks
     where user_id = v_uid and opportunity_id = p_opportunity_id and resume_id = v_resume.id;
  end if;
  -- An employer always receives a resume and the result of checking that same resume.
  if v_company and v_resume.id is null then
    raise exception 'RESUME_REQUIRED' using errcode = 'P0001';
  end if;
  if v_company and v_check.id is null then
    raise exception 'ELIGIBILITY_REQUIRED' using errcode = 'P0001';
  end if;
  if v_check.id is not null then
    v_status := case v_check.overall_status when 'eligible' then 'Meets Baseline Eligibility'
      when 'partially_eligible' then 'Partially Eligible' when 'needs_clarification' then 'Needs Clarification'
      else 'Not Eligible' end;
  end if;

  -- Only an assessment taken for THIS opportunity belongs to the application.
  select * into v_attempt from public.assessment_attempts
   where user_id = v_uid and opportunity_id = p_opportunity_id and status = 'submitted'
   order by submitted_at desc limit 1;

  insert into public.applications as a
    (user_id, opportunity_id, opportunity, assessment_module_id, stage, eligibility_status, assessment_status, submitted_at, submission)
  values (
    v_uid, p_opportunity_id, p_opportunity, p_module_id,
    case when v_attempt.id is not null then 'Skill Report Ready' when v_check.id is not null then 'Resume Matched' else 'Opportunity Selected' end,
    v_status, case when v_attempt.id is null then 'Not Started' else 'Completed' end, now(),
    jsonb_build_object(
      'resume', case when v_resume.id is null then null else jsonb_build_object(
        'id', v_resume.id, 'fileName', v_resume.file_name, 'uploadedAt', v_resume.created_at,
        'parsed', case when jsonb_typeof(p_parsed) = 'object' then p_parsed else v_resume.parsed end) end,
      'eligibility', public.eligibility_snapshot(v_check),
      'assessments', case when v_attempt.id is null then '[]'::jsonb
                          else jsonb_build_array(public.assessment_attempt_summary(v_attempt)) end
    )
  )
  on conflict (user_id, opportunity_id) do update
    set opportunity = excluded.opportunity, assessment_module_id = excluded.assessment_module_id,
        stage = excluded.stage, eligibility_status = excluded.eligibility_status,
        assessment_status = excluded.assessment_status, submitted_at = excluded.submitted_at, submission = excluded.submission
  returning * into v_app;
  return jsonb_build_object('id', v_app.id, 'submittedAt', v_app.submitted_at);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Existing applications to company listings stay visible to the recruiter
-- ---------------------------------------------------------------------------
update public.applications a
   set submitted_at = a.created_at,
       submission = jsonb_build_object(
         'legacy', true,
         'resume', (select jsonb_build_object('id', rs.id, 'fileName', rs.file_name, 'uploadedAt', rs.created_at, 'parsed', rs.parsed)
                      from public.eligibility_checks ec join public.resumes rs on rs.id = ec.resume_id
                     where ec.user_id = a.user_id and ec.opportunity_id = a.opportunity_id
                     order by ec.updated_at desc limit 1),
         'eligibility', (select public.eligibility_snapshot(ec) from public.eligibility_checks ec
                          where ec.user_id = a.user_id and ec.opportunity_id = a.opportunity_id
                          order by ec.updated_at desc limit 1),
         'assessments', coalesce((select jsonb_agg(public.assessment_attempt_summary(at) order by at.submitted_at desc)
                                    from public.assessment_attempts at
                                   where at.user_id = a.user_id and at.status = 'submitted'
                                     and (at.opportunity_id = a.opportunity_id or at.module_id = a.assessment_module_id)), '[]'::jsonb))
 where a.submitted_at is null and a.opportunity_id like 'co-%'
   -- Accounts whose existing records must not be changed (owner's decision).
   and a.user_id not in (
     'c7c3bea0-c6a5-4af2-9dc4-098a33706bfd', '8e2d788a-0b59-4abe-8097-f32fa1c9ec95', '43752d07-c84a-4070-b68a-dc25190abdae'
   )
   -- Only rows that existed before explicit submission: once the marker comment is set, never again.
   and coalesce(obj_description('public.submit_application(text,jsonb,text,jsonb)'::regprocedure, 'pg_proc'), '') <> 'legacy-applications-imported';
comment on function public.submit_application(text, jsonb, text, jsonb) is 'legacy-applications-imported';

-- ---------------------------------------------------------------------------
-- 4. submit_assessment: same scoring; the result is linked only to the
--    opportunity it was taken for, and a submitted application keeps its first result.
-- ---------------------------------------------------------------------------
create or replace function public.submit_assessment(p_attempt_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_attempt public.assessment_attempts%rowtype;
  v_q record;
  v_late boolean;
  v_auto boolean;
  v_answers jsonb := '{}'::jsonb;
  v_selected integer;
  v_original integer;
  v_correct_display integer;
  v_is_correct boolean;
  v_score integer := 0;
  v_total integer := 0;
  v_skills jsonb := '{}'::jsonb;
  v_review jsonb := '[]'::jsonb;
  v_options jsonb;
  v_raw text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_attempt from public.assessment_attempts
   where id = p_attempt_id and user_id = v_uid
   for update;
  if not found then
    raise exception 'ATTEMPT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_attempt.status <> 'in_progress' then
    raise exception 'ATTEMPT_ALREADY_SUBMITTED' using errcode = 'P0001';
  end if;

  v_auto := now() >= v_attempt.expires_at;
  -- Allow 60 seconds of network grace; later answers are not accepted.
  v_late := now() > v_attempt.expires_at + interval '60 seconds';

  for v_q in
    select q.*, ord.n
      from unnest(v_attempt.question_ids) with ordinality as ord(qid, n)
      join public.assessment_questions q on q.id = ord.qid
     order by ord.n
  loop
    v_total := v_total + 1;
    v_selected := null;
    if not v_late and p_answers ? v_q.id then
      v_raw := p_answers ->> v_q.id;
      if v_raw ~ '^[0-9]{1,2}$' and v_raw::int < cardinality(v_q.options) then
        v_selected := v_raw::int;
        v_answers := v_answers || jsonb_build_object(v_q.id, v_selected);
      end if;
    end if;

    -- Map displayed positions back to original option indexes.
    v_original := case when v_selected is null then null
                       else (v_attempt.option_orders -> v_q.id ->> v_selected)::int end;
    select (o.ordinality - 1)::int into v_correct_display
      from jsonb_array_elements_text(v_attempt.option_orders -> v_q.id) with ordinality as o(value, ordinality)
     where o.value::int = v_q.correct_index;
    v_is_correct := v_original is not null and v_original = v_q.correct_index;
    if v_is_correct then v_score := v_score + 1; end if;

    v_skills := jsonb_set(
      v_skills, array[v_q.skill_tag],
      jsonb_build_object(
        'correct', coalesce((v_skills -> v_q.skill_tag ->> 'correct')::int, 0) + case when v_is_correct then 1 else 0 end,
        'total', coalesce((v_skills -> v_q.skill_tag ->> 'total')::int, 0) + 1,
        'answered', coalesce((v_skills -> v_q.skill_tag ->> 'answered')::int, 0) + case when v_selected is null then 0 else 1 end
      )
    );

    select jsonb_agg(v_q.options[(o.value)::int + 1] order by o.ordinality)
      into v_options
      from jsonb_array_elements_text(v_attempt.option_orders -> v_q.id) with ordinality as o(value, ordinality);

    v_review := v_review || jsonb_build_object(
      'questionId', v_q.id, 'type', v_q.type, 'skillTag', v_q.skill_tag, 'prompt', v_q.prompt,
      'codeSnippet', v_q.code_snippet, 'options', v_options,
      'selectedIndex', v_selected, 'correctIndex', v_correct_display,
      'isCorrect', v_is_correct, 'explanation', v_q.explanation
    );
  end loop;

  update public.assessment_attempts
     set status = 'submitted',
         answers = v_answers,
         score = v_score,
         total = v_total,
         percentage = case when v_total = 0 then 0 else round(v_score * 100.0 / v_total, 2) end,
         skill_results = v_skills,
         review = v_review,
         auto_submitted = v_auto,
         submitted_at = now()
   where id = v_attempt.id
   returning * into v_attempt;

  -- Practice attempts (no opportunity) never change an application. An application that was
  -- submitted before the assessment receives its first result; later retests do not replace it.
  update public.applications
     set stage = 'Skill Report Ready', assessment_status = 'Completed',
         submission = case when submitted_at is not null
           then jsonb_set(coalesce(submission, '{}'::jsonb), '{assessments}', jsonb_build_array(public.assessment_attempt_summary(v_attempt)))
           else submission end
   where user_id = v_uid and opportunity_id = v_attempt.opportunity_id
     and (submitted_at is null or jsonb_array_length(coalesce(submission -> 'assessments', '[]'::jsonb)) = 0);

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'moduleId', v_attempt.module_id,
    'score', v_attempt.score,
    'total', v_attempt.total,
    'percentage', v_attempt.percentage,
    'skillResults', v_attempt.skill_results,
    'review', v_attempt.review,
    'autoSubmitted', v_attempt.auto_submitted,
    'lateAnswersDiscarded', v_late,
    'submittedAt', v_attempt.submitted_at
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Interview details (written only by hr_set_application_review)
-- ---------------------------------------------------------------------------
alter table public.application_reviews
  add column if not exists interview_at timestamptz,
  add column if not exists interview_link text not null default '',
  add column if not exists interview_venue text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'application_reviews_interview_check') then
    alter table public.application_reviews add constraint application_reviews_interview_check
      check (char_length(interview_link) <= 500 and char_length(interview_venue) <= 300);
  end if;
end $$;

drop function if exists public.hr_set_application_review(uuid, text, text);
create or replace function public.hr_set_application_review(
  p_application_id uuid,
  p_status text,
  p_notes text,
  p_interview_at timestamptz default null,
  p_interview_link text default '',
  p_interview_venue text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := public.hr_current_company_id();
  v_opportunity text;
  v_old public.application_reviews%rowtype;
  v_review public.application_reviews%rowtype;
  v_link text := trim(coalesce(p_interview_link, ''));
  v_venue text := trim(coalesce(p_interview_venue, ''));
begin
  if v_company is null then
    raise exception 'HR_NOT_APPROVED' using errcode = '42501';
  end if;
  if p_status not in ('Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Rejected', 'Selected') then
    raise exception 'INVALID_STATUS' using errcode = '22023';
  end if;
  select a.opportunity_id into v_opportunity
    from public.applications a
    join public.company_opportunities o on o.id = a.opportunity_id and o.company_id = v_company
   where a.id = p_application_id and a.submitted_at is not null;
  if v_opportunity is null then
    raise exception 'APPLICATION_NOT_FOUND' using errcode = 'P0002';
  end if;
  select * into v_old from public.application_reviews where application_id = p_application_id;

  if p_status = 'Interview Scheduled' then
    if p_interview_at is null or (v_link = '' and v_venue = '') then
      raise exception 'INTERVIEW_DETAILS_REQUIRED' using errcode = '22023';
    end if;
    if v_link <> '' and v_link !~* '^https?://[^\s]+$' then
      raise exception 'INTERVIEW_LINK_INVALID' using errcode = '22023';
    end if;
    if p_interview_at < now() and p_interview_at is distinct from v_old.interview_at then
      raise exception 'INTERVIEW_IN_PAST' using errcode = '22023';
    end if;
  end if;

  insert into public.application_reviews
    (application_id, company_id, opportunity_id, status, notes, updated_by, interview_at, interview_link, interview_venue)
  values (
    p_application_id, v_company, v_opportunity, p_status, left(coalesce(p_notes, ''), 4000), auth.uid(),
    case when p_status = 'Interview Scheduled' then p_interview_at end,
    case when p_status = 'Interview Scheduled' then left(v_link, 500) else '' end,
    case when p_status = 'Interview Scheduled' then left(v_venue, 300) else '' end
  )
  on conflict (application_id) do update
    set status = excluded.status, notes = excluded.notes, updated_by = excluded.updated_by,
        -- Moving on (Selected, Rejected, ...) keeps the interview on record.
        interview_at = coalesce(excluded.interview_at, public.application_reviews.interview_at),
        interview_link = case when excluded.interview_at is null then public.application_reviews.interview_link else excluded.interview_link end,
        interview_venue = case when excluded.interview_at is null then public.application_reviews.interview_venue else excluded.interview_venue end
  returning * into v_review;
  return jsonb_build_object(
    'status', v_review.status, 'notes', v_review.notes, 'updatedAt', v_review.updated_at,
    'interviewAt', v_review.interview_at, 'interviewLink', v_review.interview_link, 'interviewVenue', v_review.interview_venue
  );
end;
$$;

-- What a student may see about their own applications: status and interview
-- details. Internal recruiter notes are never returned.
create or replace function public.my_application_updates()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'applicationId', a.id, 'status', coalesce(r.status, 'Applied'), 'updatedAt', r.updated_at,
    'interviewAt', case when r.status = 'Interview Scheduled' then r.interview_at end,
    'interviewLink', case when r.status = 'Interview Scheduled' then r.interview_link else '' end,
    'interviewVenue', case when r.status = 'Interview Scheduled' then r.interview_venue else '' end
  )), '[]'::jsonb)
  from public.applications a
  left join public.application_reviews r on r.application_id = a.id
  where a.user_id = auth.uid() and a.submitted_at is not null and a.opportunity_id like 'co-%'
$$;

-- ---------------------------------------------------------------------------
-- 6. Candidate access: submitted applications only, read from the frozen record
-- ---------------------------------------------------------------------------
create or replace function public.hr_list_candidates()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := public.hr_current_company_id();
begin
  if v_company is null then
    raise exception 'HR_NOT_APPROVED' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'applicationId', a.id, 'opportunityId', o.id, 'opportunityTitle', o.title,
      'candidateName', coalesce(nullif(p.full_name, ''), 'Name not provided'),
      'candidateEmail', coalesce(p.email, ''),
      'institution', coalesce(nullif(p.institution, ''), a.submission #>> '{resume,parsed,education,0,institution}', ''),
      'appliedAt', a.submitted_at, 'applicationStage', a.stage,
      'eligibilityStatus', a.eligibility_status,
      'eligibilityOverall', a.submission #>> '{eligibility,overall}',
      'metCount', (a.submission #>> '{eligibility,metCount}')::int,
      'missingCount', (a.submission #>> '{eligibility,missingCount}')::int,
      'unclearCount', (a.submission #>> '{eligibility,unclearCount}')::int,
      'assessmentStatus', a.assessment_status,
      'assessmentScore', (t.value ->> 'score')::int, 'assessmentTotal', (t.value ->> 'total')::int,
      'assessmentPercentage', (t.value ->> 'percentage')::numeric,
      'assessmentSubmittedAt', t.value ->> 'submittedAt',
      'assessmentDurationSeconds', (t.value ->> 'durationSeconds')::int,
      'assessmentAttemptNumber', (t.value ->> 'attemptNumber')::int,
      'recruitmentStatus', coalesce(r.status, 'Applied'), 'reviewUpdatedAt', r.updated_at, 'interviewAt', r.interview_at
    ) order by a.submitted_at desc)
    from public.applications a
    join public.company_opportunities o on o.id = a.opportunity_id and o.company_id = v_company
    left join public.profiles p on p.id = a.user_id
    left join public.application_reviews r on r.application_id = a.id
    left join lateral (select a.submission #> '{assessments,0}' as value) t on true
   where a.submitted_at is not null
  ), '[]'::jsonb);
end;
$$;

create or replace function public.hr_candidate_detail(p_application_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := public.hr_current_company_id();
  v_app public.applications%rowtype;
  v_opp public.company_opportunities%rowtype;
  v_profile public.profiles%rowtype;
  v_review public.application_reviews%rowtype;
begin
  if v_company is null then
    raise exception 'HR_NOT_APPROVED' using errcode = '42501';
  end if;
  select a.* into v_app from public.applications a
    join public.company_opportunities o on o.id = a.opportunity_id and o.company_id = v_company
   where a.id = p_application_id and a.submitted_at is not null;
  if not found then
    -- Same error for a missing, unsubmitted or foreign application: never reveal which.
    raise exception 'APPLICATION_NOT_FOUND' using errcode = 'P0002';
  end if;
  select * into v_opp from public.company_opportunities where id = v_app.opportunity_id;
  select * into v_profile from public.profiles where id = v_app.user_id;
  select * into v_review from public.application_reviews where application_id = v_app.id;

  return jsonb_build_object(
    'application', jsonb_build_object(
      'id', v_app.id, 'appliedAt', v_app.submitted_at, 'updatedAt', v_app.updated_at, 'stage', v_app.stage,
      'eligibilityStatus', v_app.eligibility_status, 'assessmentStatus', v_app.assessment_status,
      'assessmentModuleId', v_app.assessment_module_id,
      'legacy', coalesce((v_app.submission ->> 'legacy')::boolean, false)
    ),
    'opportunity', jsonb_build_object(
      'id', v_opp.id, 'title', v_opp.title, 'mandatorySkills', to_jsonb(v_opp.mandatory_skills),
      'preferredSkills', to_jsonb(v_opp.preferred_skills), 'experience', v_opp.experience,
      'qualification', v_opp.qualification, 'status', v_opp.status, 'applicationDeadline', v_opp.application_deadline
    ),
    'candidate', jsonb_build_object(
      'fullName', coalesce(nullif(v_profile.full_name, ''), 'Name not provided'),
      'email', v_profile.email, 'phone', v_profile.phone, 'city', v_profile.city, 'state', v_profile.state,
      'degree', v_profile.degree, 'branch', v_profile.branch, 'institution', v_profile.institution,
      'graduationYear', v_profile.graduation_year, 'cgpa', v_profile.cgpa,
      'linkedinUrl', v_profile.linkedin_url, 'githubUrl', v_profile.github_url
    ),
    'eligibility', nullif(v_app.submission -> 'eligibility', 'null'::jsonb),
    'resume', nullif(v_app.submission -> 'resume', 'null'::jsonb),
    'assessments', coalesce(v_app.submission -> 'assessments', '[]'::jsonb),
    'review', jsonb_build_object(
      'status', coalesce(v_review.status, 'Applied'), 'notes', coalesce(v_review.notes, ''),
      'updatedAt', v_review.updated_at, 'interviewAt', v_review.interview_at,
      'interviewLink', coalesce(v_review.interview_link, ''), 'interviewVenue', coalesce(v_review.interview_venue, '')
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke all on function public.applications_company_opportunity_guard() from public, anon, authenticated;
revoke all on function public.assessment_attempt_summary(public.assessment_attempts) from public, anon, authenticated;
revoke all on function public.eligibility_snapshot(public.eligibility_checks) from public, anon, authenticated;
revoke all on function public.submit_application(text, jsonb, text, jsonb) from public, anon;
revoke all on function public.submit_assessment(uuid, jsonb) from public, anon;
revoke all on function public.my_application_updates() from public, anon;
revoke all on function public.hr_list_candidates() from public, anon;
revoke all on function public.hr_candidate_detail(uuid) from public, anon;
revoke all on function public.hr_set_application_review(uuid, text, text, timestamptz, text, text) from public, anon;
grant execute on function public.submit_application(text, jsonb, text, jsonb) to authenticated;
grant execute on function public.submit_assessment(uuid, jsonb) to authenticated;
grant execute on function public.my_application_updates() to authenticated;
grant execute on function public.hr_list_candidates() to authenticated;
grant execute on function public.hr_candidate_detail(uuid) to authenticated;
grant execute on function public.hr_set_application_review(uuid, text, text, timestamptz, text, text) to authenticated;
