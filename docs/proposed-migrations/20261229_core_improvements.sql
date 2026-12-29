-- PROPOSED, NOT APPLIED. Kept outside supabase/migrations so that no tool runs it.
-- Review it and take a backup before applying it to production.
--
-- 1. Approved recruiters can open the resume PDF of their own applicants.
-- 2. Assessments opened from a company role prefer questions on its required skills.

-- 1a. Path of the resume the candidate checked against the role they applied to.
create or replace function public.hr_candidate_resume_path(p_application_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select r.storage_path
    from public.applications a
    join public.company_opportunities o on o.id = a.opportunity_id
     and o.company_id = public.hr_current_company_id() -- null unless recruiter and company are approved
    join public.eligibility_checks e on e.user_id = a.user_id and e.opportunity_id = a.opportunity_id
    join public.resumes r on r.id = e.resume_id and r.user_id = a.user_id
   where a.id = p_application_id
   order by e.updated_at desc
   limit 1
$$;
revoke all on function public.hr_candidate_resume_path(uuid) from public, anon;
grant execute on function public.hr_candidate_resume_path(uuid) to authenticated;

-- 1b. Storage check: is this file such a resume, inside the candidate's own folder?
create or replace function public.hr_can_read_resume(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.applications a
      join public.company_opportunities o on o.id = a.opportunity_id
       and o.company_id = public.hr_current_company_id()
     where a.user_id::text = split_part(p_path, '/', 1)
       and public.hr_candidate_resume_path(a.id) = p_path
  )
$$;
revoke all on function public.hr_can_read_resume(text) from public, anon;
grant execute on function public.hr_can_read_resume(text) to authenticated;

drop policy if exists "resumes bucket: recruiters read own applicants" on storage.objects;
create policy "resumes bucket: recruiters read own applicants" on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and public.hr_can_read_resume(name));

-- 2. Same start_assessment(); only the question order changes.
do $$
declare
  v_def text := pg_get_functiondef('public.start_assessment(text, text)'::regprocedure);
  v_old text := 'order by random() limit v_module.questions_per_attempt';
  v_new text := 'order by (exists (select 1 from public.company_opportunities o, unnest(o.mandatory_skills) s '
             || 'where o.id = p_opportunity_id and lower(s) = lower(skill_tag))) desc, random() limit v_module.questions_per_attempt';
begin
  if position(v_new in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'start_assessment() differs from the expected version'; end if;
  execute replace(v_def, v_old, v_new);
end $$;

-- Still open after this migration: students can write their own rows in
-- resumes, eligibility_checks and applications through the Supabase API. The app
-- recalculates eligibility on the server, but a forged row would still be shown to
-- recruiters. Closing that needs these writes to move to a trusted server role.
