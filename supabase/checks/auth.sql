-- Disposable vanilla PostgreSQL and PGlite only. Supabase supplies these objects itself.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
grant usage on schema auth to authenticated;
insert into auth.users (email)
  select name || '@aangan.test' from unnest(array['anaya','ma','kabir','mira','appa','riya']) as name;
