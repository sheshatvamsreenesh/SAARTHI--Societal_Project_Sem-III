-- SAARTHI: 80% skill-match gate, job-relevant question selection and fullscreen
-- monitoring for assessments.
--
-- Run in the Supabase SQL Editor after 20261228100000_saarthi_access_control.sql.
--
-- Why it is needed
-- * Any signed-in student could start a role's assessment, whatever their
--   eligibility result, by opening the URL or calling the API.
-- * Questions were drawn at random from one module, whatever skills the job asks for.
-- * Leaving fullscreen or switching tabs was not recorded.
--
-- Additive: new columns with defaults and new functions. start_assessment() is
-- replaced by a version with one extra optional parameter (existing two-argument
-- calls keep working). Existing attempts, scores and questions are untouched.
-- Scoring is unchanged. Safe to run more than once.

alter table public.assessment_questions
  add column if not exists difficulty text not null default 'foundation';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'assessment_questions_difficulty_check') then
    alter table public.assessment_questions add constraint assessment_questions_difficulty_check
      check (difficulty in ('foundation', 'intermediate', 'advanced'));
  end if;
end $$;
create index if not exists assessment_questions_skill_idx on public.assessment_questions (lower(skill_tag));

alter table public.assessment_attempts
  add column if not exists violation_count integer not null default 0,
  add column if not exists proctor_events jsonb not null default '[]'::jsonb;

-- Keep in step with src/lib/eligibility/threshold.ts and src/lib/assessment/policy.ts.
create or replace function public.assessment_match_threshold()
returns integer language sql immutable set search_path = '' as $$ select 80 $$;
create or replace function public.assessment_violation_limit()
returns integer language sql immutable set search_path = '' as $$ select 3 $$;

-- ---------------------------------------------------------------------------
-- Whether a student may take the assessment for one opportunity.
-- skillMatch = mandatory skills found in the latest resume / mandatory skills listed.
-- Qualifications (education, experience, certifications) are checked separately,
-- so a high skill match never bypasses an unmet mandatory qualification.
-- ---------------------------------------------------------------------------
create or replace function public.assessment_gate(p_uid uuid, p_opportunity_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_resume uuid;
  v_check public.eligibility_checks%rowtype;
  v_total integer;
  v_met integer;
  v_pct numeric;
  v_unmet integer;
begin
  select id into v_resume from public.resumes where user_id = p_uid order by created_at desc, id desc limit 1;
  if v_resume is null then
    return jsonb_build_object('allowed', false, 'reason', 'RESUME_REQUIRED');
  end if;
  select * into v_check from public.eligibility_checks
   where user_id = p_uid and resume_id = v_resume and opportunity_id = p_opportunity_id;
  if not found then
    return jsonb_build_object('allowed', false, 'reason', 'ELIGIBILITY_REQUIRED');
  end if;

  -- A company listing edited after the check: every skill it now requires must have a row.
  if exists (
    select 1 from public.company_opportunities o, unnest(o.mandatory_skills) as s(skill)
     where o.id = p_opportunity_id
       and not exists (
         select 1 from jsonb_array_elements(v_check.requirements) r
          where lower(trim(r ->> 'requirement')) = lower(trim(s.skill)))
  ) then
    return jsonb_build_object('allowed', false, 'reason', 'ELIGIBILITY_REQUIRED');
  end if;

  select count(*), count(*) filter (where r ->> 'status' = 'Met')
    into v_total, v_met
    from jsonb_array_elements(v_check.requirements) r
   where r ->> 'category' = 'skill' and r ->> 'level' = 'mandatory';
  select count(*) into v_unmet
    from jsonb_array_elements(v_check.requirements) r
   where r ->> 'category' in ('education', 'experience', 'certification')
     and r ->> 'status' = 'Missing' and (r ->> 'blocking')::boolean;

  v_pct := case when v_total = 0 then null else floor(v_met * 100.0 / v_total) end;
  return jsonb_build_object(
    'allowed', v_unmet = 0 and (v_pct is null or v_pct >= public.assessment_match_threshold()),
    'reason', case when v_pct < public.assessment_match_threshold() then 'SKILL_MATCH_BELOW_THRESHOLD'
                   when v_unmet > 0 then 'QUALIFICATION_NOT_MET' end,
    'checkId', v_check.id, 'metSkills', v_met, 'totalSkills', v_total, 'percentage', v_pct
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- start_assessment
-- With an opportunity: refuses students below the threshold, then draws questions
-- for that job's skills (3 per mandatory skill, at most 24 questions), mixing
-- concept and applied questions, matching the job's experience level, and
-- preferring questions the student has not seen. Without one: practice, as before.
-- ---------------------------------------------------------------------------
drop function if exists public.start_assessment(text, text);
create or replace function public.start_assessment(
  p_module_id text,
  p_opportunity_id text default null,
  p_focus_tags text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_opp text := left(nullif(trim(p_opportunity_id), ''), 120);
  v_module public.assessment_modules%rowtype;
  v_recent integer;
  v_attempt public.assessment_attempts%rowtype;
  v_gate jsonb;
  v_requirements jsonb := '[]'::jsonb;
  v_mandatory text[] := '{}';
  v_preferred text[] := '{}';
  v_covered integer := 0;
  v_target integer := 1;
  v_months numeric;
  v_count integer;
  v_ids text[];
  v_orders jsonb := '{}'::jsonb;
  v_q record;
  v_questions jsonb := '[]'::jsonb;
  v_perm integer[];
  v_options jsonb;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if not public.is_student_account(v_uid) then
    raise exception 'NOT_STUDENT_ACCOUNT' using errcode = '42501';
  end if;

  select * into v_module from public.assessment_modules where id = p_module_id;
  if not found then
    raise exception 'MODULE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_opp is not null then
    v_gate := public.assessment_gate(v_uid, v_opp);
    if not (v_gate ->> 'allowed')::boolean then
      raise exception '%', v_gate ->> 'reason' using errcode = '42501';
    end if;
    select requirements into v_requirements from public.eligibility_checks where id = (v_gate ->> 'checkId')::uuid;
  end if;

  -- Resume an unexpired attempt for the same purpose instead of starting a new one.
  select * into v_attempt from public.assessment_attempts
   where user_id = v_uid and module_id = p_module_id and opportunity_id is not distinct from v_opp
     and status = 'in_progress' and expires_at > now()
   order by started_at desc limit 1;

  if not found then
    -- Premium plan or an unexpired trial: no limit. Expiry is checked here, on access.
    if not public.has_premium_access(v_uid) then
      select count(*) into v_recent from public.assessment_attempts
       where user_id = v_uid and module_id = p_module_id and started_at > now() - interval '24 hours';
      if v_recent >= public.free_attempts_per_day() then
        raise exception 'ATTEMPT_LIMIT_REACHED' using errcode = 'P0001';
      end if;
    end if;

    if v_opp is not null then
      select coalesce(array_agg(distinct lower(t.tag)) filter (where r ->> 'level' = 'mandatory'), '{}'),
             coalesce(array_agg(distinct lower(t.tag)) filter (where r ->> 'level' <> 'mandatory'), '{}')
        into v_mandatory, v_preferred
        from jsonb_array_elements(v_requirements) r,
             jsonb_array_elements_text(coalesce(r -> 'assessmentTags', '[]'::jsonb)) as t(tag)
       where r ->> 'category' = 'skill';
      v_preferred := v_preferred || coalesce((select array_agg(lower(left(f, 60))) from unnest(p_focus_tags[1:20]) f), '{}');
      -- Minimum experience asked for: 2+ years = intermediate, 5+ years = advanced.
      select max((r ->> 'minMonths')::numeric) into v_months
        from jsonb_array_elements(v_requirements) r
       where r ->> 'category' = 'experience' and r ->> 'minMonths' ~ '^[0-9]{1,4}$';
      v_target := case when coalesce(v_months, 0) >= 60 then 3 when coalesce(v_months, 0) >= 24 then 2 else 1 end;
      select count(distinct lower(skill_tag)) into v_covered
        from public.assessment_questions where lower(skill_tag) = any (v_mandatory);
    end if;

    if cardinality(v_mandatory) + cardinality(v_preferred) > 0 then
      v_count := greatest(v_module.questions_per_attempt, least(24, v_covered * 3));
      with seen as (
        select qid, count(*) as times from public.assessment_attempts a, unnest(a.question_ids) qid
         where a.user_id = v_uid group by qid
      ), pool as (
        select q.id, lower(q.skill_tag) as tag, lower(q.skill_tag) = any (v_mandatory) as required,
               coalesce(s.times, 0) as times, q.type = 'Core Concept' as concept,
               abs(case q.difficulty when 'advanced' then 3 when 'intermediate' then 2 else 1 end - v_target) as distance
          from public.assessment_questions q left join seen s on s.qid = q.id
         where lower(q.skill_tag) = any (v_mandatory || v_preferred)
      ), mixed as (
        select *, row_number() over (partition by tag, concept order by times, distance, random()) as in_type from pool
      ), ranked as (
        select *, row_number() over (partition by tag order by times, in_type, distance, random()) as pick from mixed
      ), chosen as (
        select id from ranked
         order by case when required and pick <= 3 then 0 when required then 2 else 1 end, pick, random()
         limit v_count
      )
      select array_agg(id order by random()) into v_ids from chosen;
      if v_ids is null then
        raise exception 'NO_RELEVANT_QUESTIONS' using errcode = 'P0002';
      end if;
    else
      -- Practice, or a listing that names no skills: the role's own module, unseen questions first.
      select array_agg(id) into v_ids from (
        select q.id from public.assessment_questions q
         where q.module_id = p_module_id
         order by (select count(*) from public.assessment_attempts a where a.user_id = v_uid and q.id = any (a.question_ids)), random()
         limit v_module.questions_per_attempt
      ) picked;
    end if;
    if v_ids is null then
      raise exception 'MODULE_HAS_NO_QUESTIONS' using errcode = 'P0002';
    end if;

    -- Random option order per question: displayed position -> original index.
    for v_q in select id, cardinality(options) as n from public.assessment_questions where id = any (v_ids) loop
      select array_agg(i order by random()) into v_perm from generate_series(0, v_q.n - 1) as i;
      v_orders := v_orders || jsonb_build_object(v_q.id, to_jsonb(v_perm));
    end loop;

    -- Longer papers get 90 seconds per question; never less than the module's own time.
    insert into public.assessment_attempts (user_id, module_id, opportunity_id, question_ids, option_orders, expires_at)
    values (v_uid, p_module_id, v_opp, v_ids, v_orders,
            now() + greatest(make_interval(mins => v_module.duration_minutes), cardinality(v_ids) * interval '90 seconds'))
    returning * into v_attempt;
  end if;

  -- Questions in attempt order, options in shuffled order, no answer key.
  for v_q in
    select q.*, ord.n as position
      from unnest(v_attempt.question_ids) with ordinality as ord(qid, n)
      join public.assessment_questions q on q.id = ord.qid
     order by ord.n
  loop
    select jsonb_agg(v_q.options[(o.value)::int + 1] order by o.ordinality)
      into v_options
      from jsonb_array_elements_text(v_attempt.option_orders -> v_q.id) with ordinality as o(value, ordinality);
    v_questions := v_questions || jsonb_build_object(
      'id', v_q.id, 'type', v_q.type, 'skillTag', v_q.skill_tag, 'prompt', v_q.prompt,
      'codeSnippet', v_q.code_snippet, 'options', v_options
    );
  end loop;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'moduleId', v_attempt.module_id,
    'startedAt', v_attempt.started_at,
    'expiresAt', v_attempt.expires_at,
    'serverNow', now(),
    'violationCount', v_attempt.violation_count,
    'violationLimit', public.assessment_violation_limit(),
    'questions', v_questions
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Fullscreen monitoring. Each event is stored on the attempt. Events within 3
-- seconds of the previous one are the same interruption and count once. At the
-- limit the attempt is closed: the existing 60-second grace of
-- submit_assessment() accepts the answers given so far, and nothing later.
-- ---------------------------------------------------------------------------
create or replace function public.record_assessment_event(p_attempt_id uuid, p_type text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.assessment_attempts%rowtype;
  v_last timestamptz;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_type not in ('fullscreen_exit', 'tab_hidden', 'window_blur') then
    raise exception 'INVALID_EVENT' using errcode = '22023';
  end if;
  select * into v_attempt from public.assessment_attempts
   where id = p_attempt_id and user_id = auth.uid() for update;
  if not found then
    raise exception 'ATTEMPT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_attempt.status <> 'in_progress' or v_attempt.expires_at <= now() then
    raise exception 'ATTEMPT_ALREADY_SUBMITTED' using errcode = 'P0001';
  end if;

  v_last := (v_attempt.proctor_events -> -1 ->> 'at')::timestamptz;
  v_count := v_attempt.violation_count + case when v_last is null or v_last < now() - interval '3 seconds' then 1 else 0 end;
  update public.assessment_attempts
     set violation_count = v_count,
         proctor_events = case when jsonb_array_length(proctor_events) >= 50 then proctor_events
                               else proctor_events || jsonb_build_object('type', p_type, 'at', now()) end,
         expires_at = case when v_count >= public.assessment_violation_limit() then now() else expires_at end
   where id = v_attempt.id;
  return jsonb_build_object(
    'violationCount', v_count, 'violationLimit', public.assessment_violation_limit(),
    'closed', v_count >= public.assessment_violation_limit()
  );
end;
$$;

revoke all on function public.assessment_match_threshold() from public, anon;
revoke all on function public.assessment_violation_limit() from public, anon;
revoke all on function public.assessment_gate(uuid, text) from public, anon, authenticated;
revoke all on function public.start_assessment(text, text, text[]) from public, anon;
revoke all on function public.record_assessment_event(uuid, text) from public, anon;
grant execute on function public.assessment_match_threshold() to authenticated;
grant execute on function public.assessment_violation_limit() to authenticated;
grant execute on function public.start_assessment(text, text, text[]) to authenticated;
grant execute on function public.record_assessment_event(uuid, text) to authenticated;
