-- NOT A MIGRATION. For a RESTORED COPY in a new, empty Supabase project only
-- (docs/PRODUCTION_MIGRATION_RUNBOOK.md, step 1). Never run it on production.
-- "supabase db dump" leaves out what a project adds to the auth and storage
-- schemas: SAARTHI adds this sign-up trigger and these file access rules.
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
create policy "resumes bucket: read own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "resumes bucket: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "resumes bucket: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
