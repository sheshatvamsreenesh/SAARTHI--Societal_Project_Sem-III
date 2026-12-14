-- SAARTHI core schema: profiles, resumes, eligibility, applications,
-- saved opportunities, learning progress, assessments and resume storage.
--
-- Security model
-- * Every user-owned table has Row Level Security scoped to auth.uid().
-- * The app uses only the publishable key + the student's own session.
--   Anything a student must not be able to forge (assessment scores,
--   subscription plan) is written only by SECURITY DEFINER functions or by
--   an administrator, never through direct table access.
-- * Assessment answer keys live in assessment_questions, which students
--   cannot read at all; scoring happens inside submit_assessment().

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  city text not null default '' check (char_length(city) <= 80),
  state text not null default '' check (char_length(state) <= 80),
  degree text not null default '' check (char_length(degree) <= 120),
  branch text not null default '' check (char_length(branch) <= 120),
  institution text not null default '' check (char_length(institution) <= 160),
  graduation_year text not null default '' check (char_length(graduation_year) <= 10),
  cgpa text not null default '' check (char_length(cgpa) <= 20),
  career_goal text not null default '' check (char_length(career_goal) <= 600),
  skills text[] not null default '{}' check (cardinality(skills) <= 40),
  linkedin_url text not null default '' check (char_length(linkedin_url) <= 300),
  github_url text not null default '' check (char_length(github_url) <= 300),
  -- Simulated subscription for the demonstration (no payments). Only an
  -- administrator can change it: students have no UPDATE grant on this column.
  plan text not null default 'free' check (plan in ('free', 'premium')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (
  full_name, phone, city, state, degree, branch, institution, graduation_year,
  cgpa, career_goal, skills, linkedin_url, github_url
) on public.profiles to authenticated;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile automatically for every new Auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for users created before this migration.
insert into public.profiles (id, email, full_name)
select u.id, coalesce(u.email, ''), left(coalesce(u.raw_user_meta_data ->> 'full_name', ''), 120)
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Resumes (file in private storage + extracted, parsed content)
-- ---------------------------------------------------------------------------
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) <= 200),
  file_size integer not null check (file_size > 0 and file_size <= 5242880),
  page_count integer,
  extracted_text text not null default '' check (char_length(extracted_text) <= 120000),
  parsed jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint resumes_path_in_owner_folder check (split_part(storage_path, '/', 1) = user_id::text)
);
create index resumes_user_created_idx on public.resumes (user_id, created_at desc);

alter table public.resumes enable row level security;
create policy "resumes: read own" on public.resumes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "resumes: insert own" on public.resumes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "resumes: delete own" on public.resumes
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.resumes from anon, authenticated;
grant select, insert, delete on public.resumes to authenticated;

-- ---------------------------------------------------------------------------
-- Eligibility checks (resume vs opportunity requirements)
-- ---------------------------------------------------------------------------
create table public.eligibility_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  opportunity_id text not null check (char_length(opportunity_id) <= 120),
  opportunity jsonb not null,
  requirements jsonb not null default '[]'::jsonb,
  overall_status text not null check (overall_status in ('eligible', 'partially_eligible', 'not_eligible', 'needs_clarification')),
  met_count integer not null default 0,
  missing_count integer not null default 0,
  unclear_count integer not null default 0,
  clarifications jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, resume_id, opportunity_id)
);
create index eligibility_user_updated_idx on public.eligibility_checks (user_id, updated_at desc);

alter table public.eligibility_checks enable row level security;
create policy "eligibility: read own" on public.eligibility_checks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "eligibility: insert own" on public.eligibility_checks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "eligibility: update own" on public.eligibility_checks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "eligibility: delete own" on public.eligibility_checks
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.eligibility_checks from anon, authenticated;
grant select, insert, update, delete on public.eligibility_checks to authenticated;

create trigger eligibility_updated_at before update on public.eligibility_checks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Applications (student's progress per opportunity)
-- ---------------------------------------------------------------------------
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  opportunity_id text not null check (char_length(opportunity_id) <= 120),
  opportunity jsonb not null,
  assessment_module_id text,
  stage text not null default 'Opportunity Selected' check (stage in (
    'Opportunity Selected', 'Resume Matched', 'Assessment Pending', 'Assessment Completed', 'Skill Report Ready'
  )),
  eligibility_status text not null default 'Pending Resume' check (eligibility_status in (
    'Meets Baseline Eligibility', 'Partially Eligible', 'Needs Clarification', 'Not Eligible', 'Pending Resume'
  )),
  assessment_status text not null default 'Not Started' check (assessment_status in ('Not Started', 'Scheduled', 'Completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

alter table public.applications enable row level security;
create policy "applications: read own" on public.applications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "applications: insert own" on public.applications
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "applications: update own" on public.applications
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "applications: delete own" on public.applications
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.applications from anon, authenticated;
grant select, insert, update, delete on public.applications to authenticated;

create trigger applications_updated_at before update on public.applications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Saved opportunities
-- ---------------------------------------------------------------------------
create table public.saved_opportunities (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  opportunity_id text not null check (char_length(opportunity_id) <= 120),
  opportunity jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

alter table public.saved_opportunities enable row level security;
create policy "saved: read own" on public.saved_opportunities
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved: insert own" on public.saved_opportunities
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved: delete own" on public.saved_opportunities
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.saved_opportunities from anon, authenticated;
grant select, insert, delete on public.saved_opportunities to authenticated;

-- ---------------------------------------------------------------------------
-- Learning resource progress
-- ---------------------------------------------------------------------------
create table public.learning_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  resource_id text not null check (char_length(resource_id) <= 120),
  status text not null check (status in ('Not Started', 'In Progress', 'Completed')),
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

alter table public.learning_progress enable row level security;
create policy "learning: read own" on public.learning_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "learning: insert own" on public.learning_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "learning: update own" on public.learning_progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.learning_progress from anon, authenticated;
grant select, insert, update on public.learning_progress to authenticated;

create trigger learning_progress_updated_at before update on public.learning_progress
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Assessments
-- ---------------------------------------------------------------------------
create table public.assessment_modules (
  id text primary key,
  title text not null,
  category text not null,
  description text not null default '',
  duration_minutes integer not null check (duration_minutes between 1 and 120),
  questions_per_attempt integer not null check (questions_per_attempt between 1 and 50),
  assessment_types text[] not null default '{}',
  instructions text[] not null default '{}',
  skills text[] not null default '{}',
  sort_order integer not null default 0
);

alter table public.assessment_modules enable row level security;
create policy "modules: readable by signed-in students" on public.assessment_modules
  for select to authenticated using (true);
revoke all on public.assessment_modules from anon, authenticated;
grant select on public.assessment_modules to authenticated;

-- Answer keys: no policies and no grants for students. Only the
-- SECURITY DEFINER functions below read this table.
create table public.assessment_questions (
  id text primary key,
  module_id text not null references public.assessment_modules (id) on delete cascade,
  type text not null check (type in ('Technical MCQ', 'Scenario-Based', 'Core Concept')),
  skill_tag text not null,
  prompt text not null,
  code_snippet text,
  options text[] not null check (cardinality(options) between 2 and 6),
  correct_index integer not null,
  explanation text not null default '',
  check (correct_index >= 0 and correct_index < cardinality(options))
);
create index assessment_questions_module_idx on public.assessment_questions (module_id);

alter table public.assessment_questions enable row level security;
revoke all on public.assessment_questions from anon, authenticated;

create table public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id text not null references public.assessment_modules (id),
  opportunity_id text,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  question_ids text[] not null,
  option_orders jsonb not null,
  answers jsonb,
  score integer,
  total integer,
  percentage numeric(5, 2),
  skill_results jsonb,
  review jsonb,
  auto_submitted boolean not null default false,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz
);
create index assessment_attempts_user_idx on public.assessment_attempts (user_id, started_at desc);

alter table public.assessment_attempts enable row level security;
create policy "attempts: read own" on public.assessment_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
-- No insert/update/delete grants: attempts are written only by the functions below.
revoke all on public.assessment_attempts from anon, authenticated;
grant select on public.assessment_attempts to authenticated;

-- Free students: limited attempts per module per day. Premium: unlimited.
create or replace function public.free_attempts_per_day()
returns integer language sql immutable set search_path = '' as $$ select 3 $$;

create or replace function public.start_assessment(p_module_id text, p_opportunity_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_module public.assessment_modules%rowtype;
  v_plan text;
  v_recent integer;
  v_attempt public.assessment_attempts%rowtype;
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

  select * into v_module from public.assessment_modules where id = p_module_id;
  if not found then
    raise exception 'MODULE_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Resume an unexpired attempt instead of starting a new one.
  select * into v_attempt from public.assessment_attempts
   where user_id = v_uid and module_id = p_module_id and status = 'in_progress' and expires_at > now()
   order by started_at desc limit 1;

  if not found then
    select plan into v_plan from public.profiles where id = v_uid;
    if coalesce(v_plan, 'free') <> 'premium' then
      select count(*) into v_recent from public.assessment_attempts
       where user_id = v_uid and module_id = p_module_id and started_at > now() - interval '24 hours';
      if v_recent >= public.free_attempts_per_day() then
        raise exception 'ATTEMPT_LIMIT_REACHED' using errcode = 'P0001';
      end if;
    end if;

    select array_agg(id) into v_ids from (
      select id from public.assessment_questions where module_id = p_module_id
      order by random() limit v_module.questions_per_attempt
    ) picked;
    if v_ids is null then
      raise exception 'MODULE_HAS_NO_QUESTIONS' using errcode = 'P0002';
    end if;

    -- Random option order per question: displayed position -> original index.
    for v_q in select id, cardinality(options) as n from public.assessment_questions where id = any (v_ids) loop
      select array_agg(i order by random()) into v_perm from generate_series(0, v_q.n - 1) as i;
      v_orders := v_orders || jsonb_build_object(v_q.id, to_jsonb(v_perm));
    end loop;

    insert into public.assessment_attempts (user_id, module_id, opportunity_id, question_ids, option_orders, expires_at)
    values (v_uid, p_module_id, left(p_opportunity_id, 120), v_ids, v_orders,
            now() + make_interval(mins => v_module.duration_minutes))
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
    'questions', v_questions
  );
end;
$$;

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

  update public.applications
     set stage = 'Skill Report Ready', assessment_status = 'Completed'
   where user_id = v_uid
     and (assessment_module_id = v_attempt.module_id or opportunity_id = v_attempt.opportunity_id);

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

revoke all on function public.start_assessment(text, text) from public, anon;
revoke all on function public.submit_assessment(uuid, jsonb) from public, anon;
grant execute on function public.start_assessment(text, text) to authenticated;
grant execute on function public.submit_assessment(uuid, jsonb) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Simulated subscription (demo only, no payments)
-- Students cannot write profiles.plan directly (no column grant). This
-- function is the only path, and it is a clearly labelled simulation.
-- To make plans admin-only, run:
--   revoke execute on function public.set_simulated_plan(text) from authenticated;
-- and set plans with: update public.profiles set plan = 'premium' where email = '...';
-- ---------------------------------------------------------------------------
create or replace function public.set_simulated_plan(p_plan text)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_plan is null or p_plan not in ('free', 'premium') then
    raise exception 'INVALID_PLAN' using errcode = '22023';
  end if;
  update public.profiles set plan = p_plan, updated_at = now() where id = auth.uid();
  return p_plan;
end;
$$;

revoke all on function public.set_simulated_plan(text) from public, anon;
grant execute on function public.set_simulated_plan(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Private resume storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "resumes bucket: read own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "resumes bucket: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "resumes bucket: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
