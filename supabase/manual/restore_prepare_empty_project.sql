-- NOT A MIGRATION. For a NEW, EMPTY Supabase test project only, before restoring
-- (docs/BACKUP_AND_RESTORE.md, part C). Never run it on production.
-- A new project may give the browser roles access to every new table automatically.
-- An export does not take that access away again, so the copy could be more open
-- than the original. The export then sets the original project's own defaults.
do $$ begin
  if to_regclass('public.profiles') is not null then
    raise exception 'This project already contains SAARTHI. Stop: is this production?';
  end if;
end $$;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
