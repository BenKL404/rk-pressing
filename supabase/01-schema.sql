-- ============================================================================
--  RK GROUP Pressing — base de données Supabase
--  Fichier 1 sur 3 : les tables.
--
--  À exécuter dans Supabase : menu « SQL Editor », coller, « Run ».
--  Exécutez les trois fichiers dans l'ordre : 01, 02, puis 03.
--
--  Deux choix de conception méritent une explication :
--
--  1. Les identifiants sont du TEXTE, pas des uuid générés par la base.
--     La tablette doit pouvoir créer un ticket pendant une coupure de réseau,
--     donc elle fabrique l'identifiant elle-même. La base les accepte tels
--     quels : au retour du réseau, rien n'est à renuméroter.
--
--  2. Rien n'est effacé pour de bon : on pose une date dans « deleted_at ».
--     Sans cela, une tablette restée hors ligne ne saurait jamais qu'un
--     ticket a été supprimé ailleurs, et le ferait réapparaître en se
--     synchronisant.
-- ============================================================================

create extension if not exists "pgcrypto";

create schema if not exists app;

-- ----------------------------------------------------------------------------
--  Le pressing. Une seule ligne suffit aujourd'hui ; la colonne est là pour
--  qu'une deuxième boutique n'oblige pas à tout reprendre.
-- ----------------------------------------------------------------------------
create table if not exists public.pressings (
  id          uuid primary key default gen_random_uuid(),
  nom         text not null,
  cree_le     timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
--  Les personnes. Chaque employé a un vrai compte Supabase ; cette table
--  porte son rôle et son rattachement à la boutique.
-- ----------------------------------------------------------------------------
create table if not exists public.profils (
  id          uuid primary key references auth.users (id) on delete cascade,
  pressing_id uuid not null references public.pressings (id) on delete cascade,
  nom         text not null,
  role        text not null default 'employe' check (role in ('gerant', 'employe')),
  actif       boolean not null default true,
  cree_le     timestamptz not null default now(),
  maj_le      timestamptz not null default now()
);
create index if not exists profils_pressing on public.profils (pressing_id);

-- ----------------------------------------------------------------------------
--  Fonctions utilitaires : à quelle boutique appartient la personne connectée,
--  et est-elle gérante ? Elles servent dans toutes les règles de sécurité.
--  « security definer » leur permet de lire profils sans être elles-mêmes
--  soumises aux règles, ce qui éviterait sinon une récursion sans fin.
-- ----------------------------------------------------------------------------
create or replace function app.mon_pressing() returns uuid
  language sql stable security definer set search_path = public, app
as $$
  select pressing_id from public.profils where id = auth.uid() and actif
$$;

create or replace function app.est_gerant() returns boolean
  language sql stable security definer set search_path = public, app
as $$
  select coalesce((select role = 'gerant' from public.profils where id = auth.uid() and actif), false)
$$;

-- ----------------------------------------------------------------------------
--  Horodatage automatique. Toute la synchronisation repose sur « maj_le » :
--  une tablette demande « ce qui a changé depuis telle heure ».
-- ----------------------------------------------------------------------------
create or replace function app.touche_maj_le() returns trigger
  language plpgsql
as $$
begin
  new.maj_le := now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
--  Les réglages du pressing : tarifs, délais, modes de paiement.
--  Gardés en JSON parce que c'est exactement ce que l'application manipule,
--  et que la forme évolue au fil des versions.
-- ----------------------------------------------------------------------------
create table if not exists public.reglages (
  -- comme les autres tables : la boutique se déduit de la personne connectée,
  -- sinon une écriture sans pressing_id explicite est refusée par la sécurité
  pressing_id uuid primary key default app.mon_pressing() references public.pressings (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  maj_le      timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
--  Les clients.
-- ----------------------------------------------------------------------------
create table if not exists public.clients (
  id          text not null,
  pressing_id uuid not null default app.mon_pressing() references public.pressings (id) on delete cascade,
  code        text,
  nom         text not null,
  tel         text,
  quartier    text,
  repere      text,
  type        text,
  ts          bigint,
  demo        boolean not null default false,
  maj_le      timestamptz not null default now(),
  deleted_at  timestamptz,
  primary key (pressing_id, id)
);
create index if not exists clients_maj on public.clients (pressing_id, maj_le);
create index if not exists clients_nom on public.clients (pressing_id, lower(nom));

-- ----------------------------------------------------------------------------
--  Les tickets. Les lignes de vêtements et les paiements restent en JSON :
--  ils ne sont jamais interrogés séparément, toujours avec leur ticket.
--  Les montants, eux, ont leur colonne, pour pouvoir faire des totaux en SQL.
-- ----------------------------------------------------------------------------
create table if not exists public.tickets (
  id          text not null,
  pressing_id uuid not null default app.mon_pressing() references public.pressings (id) on delete cascade,
  num         integer not null,
  date        date not null,
  prevu       date,
  client      jsonb not null default '{}'::jsonb,
  lines       jsonb not null default '[]'::jsonb,
  pay         jsonb not null default '[]'::jsonb,
  express     boolean not null default false,
  ram         boolean not null default false,
  liv         boolean not null default false,
  remise      integer not null default 0,
  sous        integer not null default 0,
  exp         integer not null default 0,
  frais       integer not null default 0,
  total       integer not null default 0,
  statut      text not null default 'encours' check (statut in ('encours', 'pret', 'livre')),
  d_pret      date,
  d_livre     date,
  par         text,
  obs         text,
  ts          bigint,
  demo        boolean not null default false,
  maj_le      timestamptz not null default now(),
  deleted_at  timestamptz,
  primary key (pressing_id, id)
);
-- Deux tablettes hors ligne peuvent attribuer le même numéro. Cette contrainte
-- le fait savoir au moment de la synchronisation ; la tablette renumérote
-- alors le ticket et prévient à l'écran (voir js/store-supabase.js).
create unique index if not exists tickets_num on public.tickets (pressing_id, num) where deleted_at is null;
create index if not exists tickets_maj on public.tickets (pressing_id, maj_le);
create index if not exists tickets_statut on public.tickets (pressing_id, statut) where deleted_at is null;
create index if not exists tickets_date on public.tickets (pressing_id, date);

-- ----------------------------------------------------------------------------
--  Les dépenses.
-- ----------------------------------------------------------------------------
create table if not exists public.depenses (
  id          text not null,
  pressing_id uuid not null default app.mon_pressing() references public.pressings (id) on delete cascade,
  date        date not null,
  cat         text,
  descr       text,
  m           integer not null default 0,
  mode        text,
  par         text,
  ts          bigint,
  demo        boolean not null default false,
  maj_le      timestamptz not null default now(),
  deleted_at  timestamptz,
  primary key (pressing_id, id)
);
create index if not exists depenses_maj on public.depenses (pressing_id, maj_le);
create index if not exists depenses_date on public.depenses (pressing_id, date);

-- ----------------------------------------------------------------------------
--  La caisse : une ligne par jour. La clef est la date, comme dans
--  l'application, ce qui évite les doublons si deux tablettes comptent.
-- ----------------------------------------------------------------------------
create table if not exists public.caisse (
  pressing_id uuid not null default app.mon_pressing() references public.pressings (id) on delete cascade,
  date        date not null,
  fond        integer,
  compte      integer,
  par         text,
  demo        boolean not null default false,
  maj_le      timestamptz not null default now(),
  deleted_at  timestamptz,
  primary key (pressing_id, date)
);
create index if not exists caisse_maj on public.caisse (pressing_id, maj_le);

-- ----------------------------------------------------------------------------
--  Les horodatages se posent tout seuls.
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profils', 'reglages', 'clients', 'tickets', 'depenses', 'caisse'] loop
    execute format('drop trigger if exists maj_le on public.%I', t);
    execute format('create trigger maj_le before insert or update on public.%I
                    for each row execute function app.touche_maj_le()', t);
  end loop;
end $$;
