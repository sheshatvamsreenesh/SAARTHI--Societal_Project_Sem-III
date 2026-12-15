-- SAARTHI: Free plan default, 3-day Premium trial and access checks.
-- Run once in the Supabase SQL Editor after the two earlier migrations.
--
-- Additive only: it adds two nullable columns and functions, and replaces
-- start_assessment() and handle_new_user() with versions that behave the same
-- except where noted. It does not update, delete or reset any existing row:
-- every account keeps its current plan, attempts and data.

-- ---------------------------------------------------------------------------
-- Trial columns. Written only by start_premium_trial() (students have no
-- UPDATE grant on these columns), readable by the owner through the existing
-- "profiles: read own" policy.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists trial_started_at timestamptz,
  add column if not exists trial_ends_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_trial_window_check') then
    alter table public.profiles add constraint profiles_trial_window_check
      check ((trial_started_at is null) = (trial_ends_at is null) and (trial_ends_at is null or trial_ends_at > trial_started_at));
  end if;
end $$;

-- Length of the one-time Premium trial (keep in step with TRIAL_DAYS in src/lib/plans/config.ts).
create or replace function public.premium_trial_length()
returns interval language sql immutable set search_path = '' as $$ select interval '3 days' $$;

-- Premium access = Premium plan, or a trial that has not yet ended.
-- Evaluated on every Premium request, so an expired trial reverts to Free
-- immediately without any scheduled job.
create or replace function public.has_premium_access(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.plan = 'premium' or (p.trial_ends_at is not null and p.trial_ends_at > now())
       from public.profiles p where p.id = p_uid),
    false)
$$;

-- Starts the one-time 3-day trial for the signed-in student and returns its end time.
create or replace function public.start_premium_trial()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_ends timestamptz;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_profile.plan = 'premium' then
    raise exception 'ALREADY_PREMIUM' using errcode = 'P0001';
  end if;
  if v_profile.trial_started_at is not null then
    raise exception 'TRIAL_ALREADY_USED' using errcode = 'P0001';
  end if;
  update public.profiles
     set trial_started_at = now(), trial_ends_at = now() + public.premium_trial_length(), updated_at = now()
   where id = v_uid
  returning trial_ends_at into v_ends;
  return v_ends;
end;
$$;

-- ---------------------------------------------------------------------------
-- Assessments: same as before, but the Free limit is skipped for Premium plans
-- and for unexpired trials (previously only for plan = 'premium').
-- ---------------------------------------------------------------------------
create or replace function public.start_assessment(p_module_id text, p_opportunity_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_module public.assessment_modules%rowtype;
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
    -- Premium plan or an unexpired trial: no limit. Expiry is checked here, on access.
    if not public.has_premium_access(v_uid) then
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


-- ---------------------------------------------------------------------------
-- New accounts: always created on the Free plan (explicitly; also the column default).
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, plan)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    'free'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.premium_trial_length() from public, anon;
revoke all on function public.has_premium_access(uuid) from public, anon, authenticated;
revoke all on function public.start_premium_trial() from public, anon;
revoke all on function public.start_assessment(text, text) from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.premium_trial_length() to authenticated;
grant execute on function public.start_premium_trial() to authenticated;
grant execute on function public.start_assessment(text, text) to authenticated;
