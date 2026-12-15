-- SAARTHI HR Portal: companies, recruiter memberships, manual company approval,
-- company-owned opportunities, and recruitment status / internal notes.
--
-- Run once in the Supabase SQL Editor after the earlier migrations.
--
-- Additive only. It creates new tables, functions and policies. It does NOT
-- alter, replace or drop any existing table, policy, trigger or function, and it
-- does not touch any existing row. Student tables (profiles, resumes,
-- eligibility_checks, applications, assessment_attempts) keep their existing
-- "own rows only" policies; recruiters never get direct table access to them.
-- Recruiters read applicant data only through the SECURITY DEFINER functions
-- below, which return applicants of the caller's own approved company only.
--
-- Security model
-- * An HR account is an Auth user whose sign-up metadata says account_type = 'hr'.
--   Metadata is user-controlled, so it grants nothing by itself: it only lets the
--   user create a company record in 'email_verified' state and a 'pending'
--   recruiter membership, and only after Supabase has verified the email
--   address and the domain is not a public email provider.
-- * Access to candidate data and publishing require BOTH an 'approved' company
--   and an 'approved' membership. Only a platform administrator (a row in
--   public.platform_admins, which nobody can write through the API) can approve.
-- * Students cannot read internal notes or recruitment reviews.
--
-- Make yourself an administrator (SQL Editor, once):
--   insert into public.platform_admins (user_id)
--   select id from auth.users where email = 'admin@your-domain.example';

-- ---------------------------------------------------------------------------
-- Domain helpers
-- ---------------------------------------------------------------------------
create or replace function public.hr_normalize_domain(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(lower(trim(coalesce(p_value, ''))), '^[a-z][a-z0-9+.-]*://', ''),
        '^[^@/]*@', ''),          -- strip "user@" (emails and userinfo)
      '[/:?#].*$', ''),           -- strip port, path, query, fragment
    '^www\.', ''),
  '')
$$;

create or replace function public.hr_is_public_email_domain(p_domain text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(lower(p_domain), '') = any (array[
    'gmail.com','googlemail.com','yahoo.com','yahoo.co.in','yahoo.in','ymail.com','rocketmail.com',
    'outlook.com','outlook.in','hotmail.com','hotmail.co.in','live.com','live.in','msn.com',
    'icloud.com','me.com','mac.com','aol.com','protonmail.com','proton.me','pm.me',
    'zoho.com','zohomail.com','zohomail.in','yandex.com','yandex.ru','mail.com','gmx.com','gmx.net',
    'rediffmail.com','rediff.com','inbox.com','tutanota.com','tuta.io','hey.com','fastmail.com',
    'mail.ru','qq.com','163.com','126.com','sina.com','duck.com','hushmail.com','lycos.com',
    'mailinator.com','guerrillamail.com','10minutemail.com','tempmail.com','temp-mail.org','yopmail.com'
  ])
$$;

-- True when the email domain is the website domain or one is a subdomain of the other.
create or replace function public.hr_domains_match(p_email_domain text, p_website_domain text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_email_domain is not null and p_website_domain is not null and (
    p_email_domain = p_website_domain
    or p_email_domain like '%.' || p_website_domain
    or p_website_domain like '%.' || p_email_domain
  )
$$;

-- ---------------------------------------------------------------------------
-- Platform administrators (no API access at all: no grants, no policies)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid())
$$;

-- ---------------------------------------------------------------------------
-- Companies
-- ---------------------------------------------------------------------------
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  website text not null check (char_length(website) between 4 and 300),
  website_domain text not null check (char_length(website_domain) <= 253),
  email_domain text not null check (char_length(email_domain) <= 253),
  domain_match boolean not null default false,
  industry text not null default '' check (char_length(industry) <= 120),
  description text not null default '' check (char_length(description) <= 2000),
  location text not null default '' check (char_length(location) <= 160),
  status text not null default 'pending'
    check (status in ('pending', 'email_verified', 'under_review', 'approved', 'rejected')),
  review_note text not null default '' check (char_length(review_note) <= 1000),
  submitted_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One company record per official email domain; further recruiters join it.
create unique index if not exists companies_email_domain_key on public.companies (lower(email_domain));

drop trigger if exists companies_updated_at on public.companies;
create trigger companies_updated_at before update on public.companies
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Recruiter memberships (one company per HR account)
-- ---------------------------------------------------------------------------
create table if not exists public.company_recruiters (
  user_id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null default '' check (char_length(email) <= 320),
  designation text not null default '' check (char_length(designation) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  role text not null default 'recruiter' check (role in ('owner', 'recruiter')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists company_recruiters_company_idx on public.company_recruiters (company_id);

drop trigger if exists company_recruiters_updated_at on public.company_recruiters;
create trigger company_recruiters_updated_at before update on public.company_recruiters
  for each row execute function public.set_updated_at();

-- Company of the signed-in recruiter, only when both the company and the
-- membership are approved. NULL otherwise. Used by every HR policy/function.
create or replace function public.hr_current_company_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select r.company_id
    from public.company_recruiters r
    join public.companies c on c.id = r.company_id
   where r.user_id = auth.uid() and r.status = 'approved' and c.status = 'approved'
$$;

-- Company of the signed-in recruiter whatever its status (to show the status page).
create or replace function public.hr_my_company_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select r.company_id from public.company_recruiters r where r.user_id = auth.uid()
$$;

alter table public.companies enable row level security;
drop policy if exists "companies: members read own company" on public.companies;
create policy "companies: members read own company" on public.companies
  for select to authenticated using (id = (select public.hr_my_company_id()));
drop policy if exists "companies: approved recruiters update own company" on public.companies;
create policy "companies: approved recruiters update own company" on public.companies
  for update to authenticated
  using (id = (select public.hr_current_company_id()))
  with check (id = (select public.hr_current_company_id()));

revoke all on public.companies from anon, authenticated;
grant select on public.companies to authenticated;
-- Approved recruiters may edit descriptive fields only. Name, website, domains
-- and status can only change through an administrator.
grant update (industry, description, location) on public.companies to authenticated;

alter table public.company_recruiters enable row level security;
drop policy if exists "recruiters: read own membership" on public.company_recruiters;
create policy "recruiters: read own membership" on public.company_recruiters
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "recruiters: approved members read colleagues" on public.company_recruiters;
create policy "recruiters: approved members read colleagues" on public.company_recruiters
  for select to authenticated using (company_id = (select public.hr_current_company_id()));

revoke all on public.company_recruiters from anon, authenticated;
grant select on public.company_recruiters to authenticated;

-- ---------------------------------------------------------------------------
-- HR account bootstrap: called by the HR portal after sign-in. Idempotent.
-- Creates the company (or joins the existing company for the same domain) with
-- a pending membership, only for verified emails on non-public domains.
-- ---------------------------------------------------------------------------
create or replace function public.hr_account_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_user record;
  v_meta jsonb;
  v_email_domain text;
  v_website text;
  v_website_domain text;
  v_company public.companies%rowtype;
  v_member public.company_recruiters%rowtype;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_member from public.company_recruiters where user_id = v_uid;

  if not found then
    select u.email, u.email_confirmed_at, coalesce(u.raw_user_meta_data, '{}'::jsonb) as meta
      into v_user from auth.users u where u.id = v_uid;
    v_meta := v_user.meta;
    if coalesce(v_meta ->> 'account_type', '') <> 'hr' then
      raise exception 'NOT_HR_ACCOUNT' using errcode = 'P0001';
    end if;
    if v_user.email_confirmed_at is null then
      raise exception 'EMAIL_NOT_VERIFIED' using errcode = 'P0001';
    end if;

    v_email_domain := public.hr_normalize_domain(v_user.email);
    if v_email_domain is null or public.hr_is_public_email_domain(v_email_domain) then
      raise exception 'PUBLIC_EMAIL_DOMAIN' using errcode = 'P0001';
    end if;

    select * into v_company from public.companies where lower(email_domain) = v_email_domain;
    if not found then
      v_website := left(trim(coalesce(v_meta ->> 'company_website', '')), 300);
      v_website_domain := coalesce(public.hr_normalize_domain(v_website), '');
      if char_length(v_website) < 4 or v_website_domain = '' then
        raise exception 'INVALID_COMPANY_DETAILS' using errcode = '22023';
      end if;
      if char_length(trim(coalesce(v_meta ->> 'company_name', ''))) < 2 then
        raise exception 'INVALID_COMPANY_DETAILS' using errcode = '22023';
      end if;
      insert into public.companies (name, website, website_domain, email_domain, domain_match, status, created_by)
      values (
        left(trim(v_meta ->> 'company_name'), 160), v_website, left(v_website_domain, 253), v_email_domain,
        public.hr_domains_match(v_email_domain, v_website_domain), 'email_verified', v_uid
      )
      returning * into v_company;
    end if;

    insert into public.company_recruiters (user_id, company_id, full_name, email, designation, phone, role, status)
    values (
      v_uid, v_company.id,
      left(trim(coalesce(v_meta ->> 'full_name', '')), 120),
      left(coalesce(v_user.email, ''), 320),
      left(trim(coalesce(v_meta ->> 'designation', '')), 120),
      left(trim(coalesce(v_meta ->> 'phone', '')), 30),
      case when v_company.created_by = v_uid then 'owner' else 'recruiter' end,
      'pending'
    )
    returning * into v_member;
  end if;

  select * into v_company from public.companies where id = v_member.company_id;

  return jsonb_build_object(
    'company', jsonb_build_object(
      'id', v_company.id, 'name', v_company.name, 'website', v_company.website,
      'websiteDomain', v_company.website_domain, 'emailDomain', v_company.email_domain,
      'domainMatch', v_company.domain_match, 'industry', v_company.industry,
      'description', v_company.description, 'location', v_company.location,
      'status', v_company.status, 'reviewNote', v_company.review_note,
      'submittedAt', v_company.submitted_at, 'reviewedAt', v_company.reviewed_at
    ),
    'membership', jsonb_build_object(
      'fullName', v_member.full_name, 'email', v_member.email, 'designation', v_member.designation,
      'phone', v_member.phone, 'role', v_member.role, 'status', v_member.status
    ),
    'approved', v_company.status = 'approved' and v_member.status = 'approved'
  );
end;
$$;

-- The company owner completes the profile and submits it for manual review.
create or replace function public.hr_submit_company_for_review(p_industry text, p_description text, p_location text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.company_recruiters%rowtype;
  v_company public.companies%rowtype;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  select * into v_member from public.company_recruiters where user_id = auth.uid();
  if not found or v_member.role <> 'owner' then
    raise exception 'NOT_COMPANY_OWNER' using errcode = '42501';
  end if;
  select * into v_company from public.companies where id = v_member.company_id for update;
  if v_company.status not in ('email_verified', 'under_review') then
    raise exception 'INVALID_COMPANY_STATUS' using errcode = 'P0001';
  end if;
  if char_length(trim(coalesce(p_industry, ''))) < 2 or char_length(trim(coalesce(p_description, ''))) < 20
     or char_length(trim(coalesce(p_location, ''))) < 2 then
    raise exception 'INVALID_COMPANY_DETAILS' using errcode = '22023';
  end if;
  update public.companies
     set industry = left(trim(p_industry), 120), description = left(trim(p_description), 2000),
         location = left(trim(p_location), 160), status = 'under_review',
         submitted_at = coalesce(submitted_at, now())
   where id = v_company.id;
  return 'under_review';
end;
$$;

-- ---------------------------------------------------------------------------
-- Administrator review (callable only by platform_admins members)
-- ---------------------------------------------------------------------------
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
      'description', c.description, 'location', c.location, 'status', c.status,
      'reviewNote', c.review_note, 'submittedAt', c.submitted_at, 'createdAt', c.created_at,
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
  update public.company_recruiters set status = p_decision where user_id = p_user_id;
  if not found then
    raise exception 'RECRUITER_NOT_FOUND' using errcode = 'P0002';
  end if;
  return p_decision;
end;
$$;

-- ---------------------------------------------------------------------------
-- Company-owned opportunities (kept apart from Jooble/sample listings, which
-- are never stored in the database; ids use the 'co-' prefix)
-- ---------------------------------------------------------------------------
create table if not exists public.company_opportunities (
  id text primary key default ('co-' || replace(gen_random_uuid()::text, '-', '')),
  company_id uuid not null references public.companies (id) on delete cascade,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  title text not null check (char_length(title) between 3 and 160),
  description text not null default '' check (char_length(description) <= 6000),
  category text not null default 'Other Opportunities' check (char_length(category) <= 80),
  mandatory_skills text[] not null default '{}' check (cardinality(mandatory_skills) <= 20),
  preferred_skills text[] not null default '{}' check (cardinality(preferred_skills) <= 20),
  experience text not null default '' check (char_length(experience) <= 120),
  qualification text not null default '' check (char_length(qualification) <= 300),
  location text not null default '' check (char_length(location) <= 160),
  work_mode text not null default 'Not Specified' check (work_mode in ('Remote', 'Hybrid', 'On-Site', 'Not Specified')),
  employment_type text not null default 'Full-Time'
    check (employment_type in ('Internship', 'Full-Time', 'Graduate Trainee', 'Apprenticeship')),
  stipend_or_ctc text not null default '' check (char_length(stipend_or_ctc) <= 120),
  application_deadline date,
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_opportunities_id_format check (id ~ '^co-[a-f0-9]{32}$')
);
create index if not exists company_opportunities_company_idx on public.company_opportunities (company_id, updated_at desc);
create index if not exists company_opportunities_published_idx on public.company_opportunities (status, published_at desc);

create or replace function public.company_opportunities_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.company_id := old.company_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists company_opportunities_guard on public.company_opportunities;
create trigger company_opportunities_guard before insert or update on public.company_opportunities
  for each row execute function public.company_opportunities_guard();

alter table public.company_opportunities enable row level security;
drop policy if exists "company opportunities: approved recruiters read own" on public.company_opportunities;
create policy "company opportunities: approved recruiters read own" on public.company_opportunities
  for select to authenticated using (company_id = (select public.hr_current_company_id()));
drop policy if exists "company opportunities: approved recruiters insert own" on public.company_opportunities;
create policy "company opportunities: approved recruiters insert own" on public.company_opportunities
  for insert to authenticated with check (company_id = (select public.hr_current_company_id()));
drop policy if exists "company opportunities: approved recruiters update own" on public.company_opportunities;
create policy "company opportunities: approved recruiters update own" on public.company_opportunities
  for update to authenticated
  using (company_id = (select public.hr_current_company_id()))
  with check (company_id = (select public.hr_current_company_id()));
drop policy if exists "company opportunities: approved recruiters delete own drafts" on public.company_opportunities;
create policy "company opportunities: approved recruiters delete own drafts" on public.company_opportunities
  for delete to authenticated using (company_id = (select public.hr_current_company_id()) and status = 'draft');

revoke all on public.company_opportunities from anon, authenticated;
grant select, insert, delete on public.company_opportunities to authenticated;
grant update (
  title, description, category, mandatory_skills, preferred_skills, experience, qualification,
  location, work_mode, employment_type, stipend_or_ctc, application_deadline, status
) on public.company_opportunities to authenticated;

-- Published opportunities of approved companies, for the student listing.
-- Returns listing fields and the company's public name/website only.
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
    'applicationDeadline', o.application_deadline, 'publishedAt', o.published_at,
    'companyName', c.name, 'companyWebsite', c.website, 'companyIndustry', c.industry
  ) order by o.published_at desc), '[]'::jsonb)
  from public.company_opportunities o
  join public.companies c on c.id = o.company_id
  where o.status = 'published' and c.status = 'approved'
    and (o.application_deadline is null or o.application_deadline >= current_date)
    and (p_id is null or o.id = p_id)
$$;

-- Students may only apply to company opportunities that are currently
-- published, by an approved company, and before the deadline. Applies to
-- 'co-' ids only; sample and Jooble applications are unaffected. Existing rows
-- are not checked (insert, or a change of opportunity_id, only).
create or replace function public.applications_company_opportunity_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.opportunity_id like 'co-%' and (tg_op = 'INSERT' or new.opportunity_id is distinct from old.opportunity_id) then
    if not exists (
      select 1 from public.company_opportunities o
        join public.companies c on c.id = o.company_id
       where o.id = new.opportunity_id and o.status = 'published' and c.status = 'approved'
         and (o.application_deadline is null or o.application_deadline >= current_date)
    ) then
      raise exception 'OPPORTUNITY_NOT_OPEN' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.applications_company_opportunity_guard() from public, anon, authenticated;

drop trigger if exists applications_company_opportunity_guard on public.applications;
create trigger applications_company_opportunity_guard before insert or update of opportunity_id on public.applications
  for each row execute function public.applications_company_opportunity_guard();

-- ---------------------------------------------------------------------------
-- Recruitment reviews: HR status + internal notes, separate from the student's
-- automated eligibility (which HR can never write).
-- ---------------------------------------------------------------------------
create table if not exists public.application_reviews (
  application_id uuid primary key references public.applications (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  opportunity_id text not null references public.company_opportunities (id) on delete cascade,
  status text not null default 'Applied'
    check (status in ('Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Rejected', 'Selected')),
  notes text not null default '' check (char_length(notes) <= 4000),
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists application_reviews_company_idx on public.application_reviews (company_id);

drop trigger if exists application_reviews_updated_at on public.application_reviews;
create trigger application_reviews_updated_at before update on public.application_reviews
  for each row execute function public.set_updated_at();

alter table public.application_reviews enable row level security;
drop policy if exists "reviews: approved recruiters read own company" on public.application_reviews;
create policy "reviews: approved recruiters read own company" on public.application_reviews
  for select to authenticated using (company_id = (select public.hr_current_company_id()));
-- Writes only through hr_set_application_review().
revoke all on public.application_reviews from anon, authenticated;
grant select on public.application_reviews to authenticated;

-- ---------------------------------------------------------------------------
-- Candidate access for approved recruiters (own company's applicants only)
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
      'appliedAt', a.created_at, 'applicationStage', a.stage,
      'eligibilityStatus', a.eligibility_status,
      'eligibilityOverall', e.overall_status, 'metCount', e.met_count,
      'missingCount', e.missing_count, 'unclearCount', e.unclear_count,
      'assessmentStatus', a.assessment_status,
      'assessmentScore', t.score, 'assessmentTotal', t.total, 'assessmentPercentage', t.percentage,
      'recruitmentStatus', coalesce(r.status, 'Applied'), 'reviewUpdatedAt', r.updated_at
    ) order by a.created_at desc)
    from public.applications a
    join public.company_opportunities o on o.id = a.opportunity_id and o.company_id = v_company
    left join public.profiles p on p.id = a.user_id
    left join public.application_reviews r on r.application_id = a.id
    left join lateral (
      select ec.overall_status, ec.met_count, ec.missing_count, ec.unclear_count
        from public.eligibility_checks ec
       where ec.user_id = a.user_id and ec.opportunity_id = a.opportunity_id
       order by ec.updated_at desc limit 1
    ) e on true
    left join lateral (
      select at.score, at.total, at.percentage
        from public.assessment_attempts at
       where at.user_id = a.user_id and at.status = 'submitted'
         and (at.opportunity_id = a.opportunity_id or at.module_id = a.assessment_module_id)
       order by at.submitted_at desc limit 1
    ) t on true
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
  v_check public.eligibility_checks%rowtype;
  v_resume jsonb;
  v_attempts jsonb;
  v_review public.application_reviews%rowtype;
begin
  if v_company is null then
    raise exception 'HR_NOT_APPROVED' using errcode = '42501';
  end if;
  select * into v_app from public.applications where id = p_application_id;
  if not found then
    raise exception 'APPLICATION_NOT_FOUND' using errcode = 'P0002';
  end if;
  select * into v_opp from public.company_opportunities where id = v_app.opportunity_id and company_id = v_company;
  if not found then
    -- Same error as a missing row: never reveal applications of other companies.
    raise exception 'APPLICATION_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_profile from public.profiles where id = v_app.user_id;
  select * into v_check from public.eligibility_checks
   where user_id = v_app.user_id and opportunity_id = v_app.opportunity_id
   order by updated_at desc limit 1;

  -- Only the resume the candidate checked against THIS opportunity (parsed content, no file).
  if v_check.id is not null then
    select jsonb_build_object('fileName', rs.file_name, 'uploadedAt', rs.created_at, 'parsed', rs.parsed)
      into v_resume from public.resumes rs where rs.id = v_check.resume_id and rs.user_id = v_app.user_id;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'moduleId', at.module_id, 'moduleTitle', m.title, 'score', at.score, 'total', at.total,
      'percentage', at.percentage, 'skillResults', at.skill_results, 'autoSubmitted', at.auto_submitted,
      'submittedAt', at.submitted_at
    ) order by at.submitted_at desc), '[]'::jsonb)
    into v_attempts
    from public.assessment_attempts at
    left join public.assessment_modules m on m.id = at.module_id
   where at.user_id = v_app.user_id and at.status = 'submitted'
     and (at.opportunity_id = v_app.opportunity_id or at.module_id = v_app.assessment_module_id);

  select * into v_review from public.application_reviews where application_id = v_app.id;

  return jsonb_build_object(
    'application', jsonb_build_object(
      'id', v_app.id, 'appliedAt', v_app.created_at, 'updatedAt', v_app.updated_at, 'stage', v_app.stage,
      'eligibilityStatus', v_app.eligibility_status, 'assessmentStatus', v_app.assessment_status,
      'assessmentModuleId', v_app.assessment_module_id
    ),
    'opportunity', jsonb_build_object(
      'id', v_opp.id, 'title', v_opp.title, 'mandatorySkills', to_jsonb(v_opp.mandatory_skills),
      'preferredSkills', to_jsonb(v_opp.preferred_skills), 'experience', v_opp.experience,
      'qualification', v_opp.qualification, 'status', v_opp.status
    ),
    'candidate', jsonb_build_object(
      'fullName', coalesce(nullif(v_profile.full_name, ''), 'Name not provided'),
      'email', v_profile.email, 'phone', v_profile.phone, 'city', v_profile.city, 'state', v_profile.state,
      'degree', v_profile.degree, 'branch', v_profile.branch, 'institution', v_profile.institution,
      'graduationYear', v_profile.graduation_year, 'cgpa', v_profile.cgpa,
      'linkedinUrl', v_profile.linkedin_url, 'githubUrl', v_profile.github_url
    ),
    'eligibility', case when v_check.id is null then null else jsonb_build_object(
      'overall', v_check.overall_status, 'requirements', v_check.requirements, 'metCount', v_check.met_count,
      'missingCount', v_check.missing_count, 'unclearCount', v_check.unclear_count,
      'clarifications', v_check.clarifications, 'checkedAt', v_check.updated_at
    ) end,
    'resume', v_resume,
    'assessments', v_attempts,
    'review', jsonb_build_object(
      'status', coalesce(v_review.status, 'Applied'), 'notes', coalesce(v_review.notes, ''),
      'updatedAt', v_review.updated_at
    )
  );
end;
$$;

create or replace function public.hr_set_application_review(p_application_id uuid, p_status text, p_notes text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := public.hr_current_company_id();
  v_opportunity text;
  v_review public.application_reviews%rowtype;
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
   where a.id = p_application_id;
  if v_opportunity is null then
    raise exception 'APPLICATION_NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into public.application_reviews (application_id, company_id, opportunity_id, status, notes, updated_by)
  values (p_application_id, v_company, v_opportunity, p_status, left(coalesce(p_notes, ''), 4000), auth.uid())
  on conflict (application_id) do update
    set status = excluded.status, notes = excluded.notes, updated_by = excluded.updated_by
  returning * into v_review;
  return jsonb_build_object('status', v_review.status, 'notes', v_review.notes, 'updatedAt', v_review.updated_at);
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.hr_current_company_id() from public, anon;
revoke all on function public.hr_my_company_id() from public, anon;
revoke all on function public.hr_account_status() from public, anon;
revoke all on function public.hr_submit_company_for_review(text, text, text) from public, anon;
revoke all on function public.admin_list_companies() from public, anon;
revoke all on function public.admin_review_company(uuid, text, text) from public, anon;
revoke all on function public.admin_review_recruiter(uuid, text) from public, anon;
revoke all on function public.hr_list_candidates() from public, anon;
revoke all on function public.hr_candidate_detail(uuid) from public, anon;
revoke all on function public.hr_set_application_review(uuid, text, text) from public, anon;
revoke all on function public.company_opportunities_guard() from public, anon, authenticated;

grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.hr_current_company_id() to authenticated;
grant execute on function public.hr_my_company_id() to authenticated;
grant execute on function public.hr_account_status() to authenticated;
grant execute on function public.hr_submit_company_for_review(text, text, text) to authenticated;
grant execute on function public.admin_list_companies() to authenticated;
grant execute on function public.admin_review_company(uuid, text, text) to authenticated;
grant execute on function public.admin_review_recruiter(uuid, text) to authenticated;
grant execute on function public.hr_list_candidates() to authenticated;
grant execute on function public.hr_candidate_detail(uuid) to authenticated;
grant execute on function public.hr_set_application_review(uuid, text, text) to authenticated;
grant execute on function public.public_company_opportunities(text) to anon, authenticated;
