-- Remplace, le temps d'un test, le peu que Supabase apporte en plus de
-- PostgreSQL : le schéma « auth » (les comptes), le schéma « storage »
-- (les fichiers), et la fonction auth.uid() qui dit qui est connecté.
-- Rien de tout cela ne part en production : Supabase le fournit déjà.

create schema if not exists auth;
create schema if not exists storage;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique
);

-- Dans Supabase, auth.uid() lit le jeton de la requête. Ici on la fait lire
-- un réglage de session, que le test positionne pour jouer tel ou tel employé.
create or replace function auth.uid() returns uuid
  language sql stable
as $$
  select nullif(current_setting('test.utilisateur', true), '')::uuid
$$;

create table if not exists storage.buckets (
  id text primary key,
  name text,
  public boolean default false
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  owner uuid
);

create or replace function storage.foldername(name text) returns text[]
  language sql immutable
as $$
  select string_to_array(name, '/')
$$;

-- Les rôles que Supabase crée d'office.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if;
end $$;
