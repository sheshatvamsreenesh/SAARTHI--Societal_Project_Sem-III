-- READ ONLY. Run in production right after the export and in the restored copy:
-- both results must be the same, line by line. Shows counts and fingerprints only.
with t(item, value) as (
  select 'rows ' || tablename,
         (xpath('//v/text()', query_to_xml(format(
           $f$select count(*) || ' ' || coalesce(md5(string_agg(x::text, '|' order by x::text collate "C")), '-') as v from public.%I x$f$, tablename), false, true, '')))[1]::text
    from pg_tables where schemaname = 'public'
  union all
  select 'login accounts', count(*) || ' ' || md5(string_agg(concat_ws(',', id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, created_at), '|' order by id)) from auth.users
  union all
  select 'login identities', count(*) || ' ' || md5(string_agg(concat_ws(',', id, user_id, provider, provider_id), '|' order by id)) from auth.identities
  union all
  select 'storage buckets', string_agg(concat_ws(' ', id, 'public=' || public, file_size_limit, allowed_mime_types::text), '; ' order by id) from storage.buckets
  union all
  select 'stored files', count(*) || ' ' || coalesce(md5(string_agg(concat_ws(',', bucket_id, name, metadata ->> 'size', metadata ->> 'eTag'), '|' order by bucket_id, name collate "C")), '-') from storage.objects
  union all
  select 'resumes without a file', count(*)::text from public.resumes r where not exists (select 1 from storage.objects o where o.bucket_id = 'resumes' and o.name = r.storage_path)
  union all
  select 'columns', count(*) || ' ' || md5(string_agg(concat_ws(',', table_name, column_name, data_type, is_nullable, column_default), '|' order by table_name collate "C", ordinal_position))
    from information_schema.columns where table_schema = 'public'
  union all
  select 'constraints', count(*) || ' ' || md5(string_agg(conrelid::regclass || conname || pg_get_constraintdef(oid), '|' order by (conrelid::regclass || conname::text) collate "C")) from pg_constraint where connamespace = 'public'::regnamespace
  union all
  select 'indexes', count(*) || ' ' || md5(string_agg(indexdef, '|' order by indexdef collate "C")) from pg_indexes where schemaname = 'public'
  union all
  select 'functions', count(*) || ' ' || md5(string_agg(replace(pg_get_functiondef(oid), chr(13), ''), '|' order by oid::regprocedure::text collate "C")) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'
  union all
  select 'triggers', count(*) || ' ' || md5(string_agg(pg_get_triggerdef(g.oid), '|' order by pg_get_triggerdef(g.oid) collate "C"))
    from pg_trigger g join pg_proc p on p.oid = g.tgfoid where not g.tgisinternal and p.pronamespace = 'public'::regnamespace
  union all
  select 'sign-up trigger on auth.users', count(*)::text from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created' and tgenabled = 'O'
  union all
  select 'policies ' || schemaname, count(*) || ' ' || md5(string_agg(concat_ws(',', tablename, policyname, permissive, roles::text, cmd, qual, with_check), '|' order by (tablename || policyname) collate "C"))
    from pg_policies where schemaname in ('public', 'storage') group by schemaname
  union all
  select 'tables with row security', count(*) filter (where relrowsecurity) || ' of ' || count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
  union all
  select 'table permissions', count(*) || ' ' || md5(string_agg(v, '|' order by v collate "C")) from (
    select concat_ws(',', c.relname, a.grantee::regrole, a.privilege_type) v from pg_class c, aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v')) s
  union all
  select 'column permissions', count(*) || ' ' || coalesce(md5(string_agg(v, '|' order by v collate "C")), '-') from (
    select concat_ws(',', c.relname, t.attname, a.grantee::regrole, a.privilege_type) v from pg_attribute t join pg_class c on c.oid = t.attrelid, aclexplode(t.attacl) a
     where c.relnamespace = 'public'::regnamespace) s
  union all
  select 'function permissions', count(*) || ' ' || md5(string_agg(v, '|' order by v collate "C")) from (
    select concat_ws(',', p.oid::regprocedure, a.grantee::regrole, a.privilege_type) v from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
     where p.pronamespace = 'public'::regnamespace) s
)
select item, value from t order by item collate "C";
