-- SAARTHI: administrator / recruiter / student separation, demo companies,
-- India-date deadlines and structured opportunity fields.
--
-- Run in the Supabase SQL Editor after 20261216120000_saarthi_hr_portal.sql.
--
-- Why it is needed
-- * is_platform_admin() accepted ANY user listed in platform_admins, including a
--   recruiter, so a recruiter listed there could approve their own company.
-- * Demo companies could not be told apart from verified employers.
-- * Deadlines were compared with the UTC date, so a role stayed open for 5.5
--   hours after its deadline had passed in India.
-- * The opportunity form needs separate pay, experience, openings and duration fields.
--
-- Additive: new nullable / defaulted columns, new functions, and replaced function
-- bodies. No row is updated or deleted; existing opportunities keep their text.
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 0. Stop before changing anything if this would leave no working administrator:
--    a recruiter is an administrator today and no separate one is ready yet.
--    See docs/PRODUCTION_MIGRATION_RUNBOOK.md, step 2.
-- ---------------------------------------------------------------------------
do $$ begin
  if exists (
    select 1 from public.platform_admins a join public.company_recruiters r on r.user_id = a.user_id
  ) and not exists (
    select 1 from public.platform_admins a join auth.users u on u.id = a.user_id
     where u.email_confirmed_at is not null
       and coalesce(u.raw_user_meta_data ->> 'account_type', '') <> 'hr'
       and not exists (select 1 from public.company_recruiters r where r.user_id = a.user_id)
  ) then
    raise exception 'SEPARATE_ADMIN_REQUIRED: add and verify an administrator who is not a recruiter before running this migration';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Platform administrators must not be recruiters
-- ---------------------------------------------------------------------------
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- An account with a recruiter membership (of any status) is never an administrator,
  -- even if it is listed in platform_admins.
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid())
     and not exists (select 1 from public.company_recruiters r where r.user_id = auth.uid())
$$;

-- True for student accounts: neither registered as HR nor a member of a company.
create or replace function public.is_student_account(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
     where u.id = p_uid and coalesce(u.raw_user_meta_data ->> 'account_type', '') <> 'hr'
  ) and not exists (select 1 from public.company_recruiters r where r.user_id = p_uid)
$$;

-- Keeps the two roles apart from now on: an administrator cannot join a company
-- and a recruiter cannot be added as an administrator. Existing rows are untouched.
create or replace function public.admin_recruiter_separation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'company_recruiters' then
    if exists (select 1 from public.platform_admins a where a.user_id = new.user_id) then
      raise exception 'ADMIN_CANNOT_BE_RECRUITER' using errcode = '42501';
    end if;
  elsif exists (select 1 from public.company_recruiters r where r.user_id = new.user_id) then
    raise exception 'RECRUITER_CANNOT_BE_ADMIN' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists admin_recruiter_separation on public.company_recruiters;
create trigger admin_recruiter_separation before insert on public.company_recruiters
  for each row execute function public.admin_recruiter_separation();
drop trigger if exists admin_recruiter_separation on public.platform_admins;
create trigger admin_recruiter_separation before insert on public.platform_admins
  for each row execute function public.admin_recruiter_separation();

-- ---------------------------------------------------------------------------
-- 2. Demo companies: set only from the SQL Editor (no API grant to write it)
-- ---------------------------------------------------------------------------
alter table public.companies add column if not exists is_demo boolean not null default false;

create or replace function public.admin_list_companies()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'website', c.website, 'websiteDomain', c.website_domain,
      'emailDomain', c.email_domain, 'domainMatch', c.domain_match, 'industry', c.industry,
      'description', c.description, 'location', c.location, 'status', c.status, 'isDemo', c.is_demo,
      'reviewNote', c.review_note, 'reviewedAt', c.reviewed_at,
      'submittedAt', c.submitted_at, 'createdAt', c.created_at,
      'recruiters', coalesce((
        select jsonb_agg(jsonb_build_object(
          'userId', r.user_id, 'fullName', r.full_name, 'email', r.email, 'designation', r.designation,
          'phone', r.phone, 'role', r.role, 'status', r.status, 'createdAt', r.created_at
        ) order by r.created_at)
        from public.company_recruiters r where r.company_id = c.id), '[]'::jsonb)
    ) order by (c.status = 'under_review') desc, c.created_at desc)
    from public.companies c), '[]'::jsonb);
end;
$$;

create or replace function public.admin_review_company(p_company_id uuid, p_decision text, p_note text default '')
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected', 'under_review') then
    raise exception 'INVALID_DECISION' using errcode = '22023';
  end if;
  -- Second line of defence: nobody reviews a company they registered or belong to.
  if exists (select 1 from public.companies c where c.id = p_company_id and c.created_by = auth.uid())
     or exists (select 1 from public.company_recruiters r where r.company_id = p_company_id and r.user_id = auth.uid()) then
    raise exception 'SELF_REVIEW_FORBIDDEN' using errcode = '42501';
  end if;
  update public.companies
     set status = p_decision, review_note = left(coalesce(p_note, ''), 1000),
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_company_id;
  if not found then
    raise exception 'COMPANY_NOT_FOUND' using errcode = 'P0002';
  end if;
  -- Approving a company also approves its owner's pending membership.
  if p_decision = 'approved' then
    update public.company_recruiters set status = 'approved'
     where company_id = p_company_id and role = 'owner' and status = 'pending';
  end if;
  return p_decision;
end;
$$;

create or replace function public.admin_review_recruiter(p_user_id uuid, p_decision text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected', 'pending') then
    raise exception 'INVALID_DECISION' using errcode = '22023';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'SELF_REVIEW_FORBIDDEN' using errcode = '42501';
  end if;
  update public.company_recruiters set status = p_decision where user_id = p_user_id;
  if not found then
    raise exception 'RECRUITER_NOT_FOUND' using errcode = 'P0002';
  end if;
  return p_decision;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Deadlines follow the date in India
-- ---------------------------------------------------------------------------
create or replace function public.india_today()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- ---------------------------------------------------------------------------
-- 4. Structured opportunity fields. stipend_or_ctc and experience keep the
--    readable text (existing rows unchanged; new saves fill both).
-- ---------------------------------------------------------------------------
alter table public.company_opportunities
  add column if not exists pay_amount text not null default '',
  add column if not exists pay_period text not null default '',
  add column if not exists min_experience_years numeric(4, 1),
  add column if not exists max_experience_years numeric(4, 1),
  add column if not exists openings integer,
  add column if not exists duration_months integer;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'company_opportunities_details_check') then
    alter table public.company_opportunities add constraint company_opportunities_details_check check (
      char_length(pay_amount) <= 40
      and pay_period in ('', 'per month', 'per year', 'per week', 'per hour', 'one-time')
      and (min_experience_years is null or min_experience_years between 0 and 50)
      and (max_experience_years is null or max_experience_years between 0 and 50)
      and (min_experience_years is null or max_experience_years is null or max_experience_years >= min_experience_years)
      and (openings is null or openings between 1 and 10000)
      and (duration_months is null or duration_months between 1 and 36)
    );
  end if;
end $$;

grant update (pay_amount, pay_period, min_experience_years, max_experience_years, openings, duration_months)
  on public.company_opportunities to authenticated;

create or replace function public.public_company_opportunities(p_id text default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id, 'title', o.title, 'description', o.description, 'category', o.category,
    'mandatorySkills', to_jsonb(o.mandatory_skills), 'preferredSkills', to_jsonb(o.preferred_skills),
    'experience', o.experience, 'qualification', o.qualification, 'location', o.location,
    'workMode', o.work_mode, 'employmentType', o.employment_type, 'stipendOrCtc', o.stipend_or_ctc,
    'minExperienceYears', o.min_experience_years, 'maxExperienceYears', o.max_experience_years,
    'openings', o.openings, 'durationMonths', o.duration_months,
    'applicationDeadline', o.application_deadline, 'publishedAt', o.published_at,
    'companyName', c.name, 'companyWebsite', c.website, 'companyIndustry', c.industry, 'isDemo', c.is_demo
  ) order by o.published_at desc), '[]'::jsonb)
  from public.company_opportunities o
  join public.companies c on c.id = o.company_id
  where o.status = 'published' and c.status = 'approved'
    and (o.application_deadline is null or o.application_deadline >= public.india_today())
    and (p_id is null or o.id = p_id)
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.is_student_account(uuid) from public, anon, authenticated;
revoke all on function public.admin_recruiter_separation() from public, anon, authenticated;
revoke all on function public.admin_list_companies() from public, anon;
revoke all on function public.admin_review_company(uuid, text, text) from public, anon;
revoke all on function public.admin_review_recruiter(uuid, text) from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.admin_list_companies() to authenticated;
grant execute on function public.admin_review_company(uuid, text, text) to authenticated;
grant execute on function public.admin_review_recruiter(uuid, text) to authenticated;
grant execute on function public.india_today() to anon, authenticated;
grant execute on function public.public_company_opportunities(text) to anon, authenticated;
