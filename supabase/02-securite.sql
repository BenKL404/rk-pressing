-- ============================================================================
--  RK GROUP Pressing — fichier 2 sur 3 : les règles de sécurité.
--
--  Les tablettes parlent directement à Supabase : c'est donc la base qui doit
--  refuser ce qui ne doit pas se faire, pas l'application. Un employé qui
--  ouvrirait la console de son navigateur ne doit pas pouvoir supprimer un
--  ticket ni changer les tarifs.
--
--  Deux niveaux :
--    - la cloison entre boutiques, posée par « pressing_id » ;
--    - les actes réservés au gérant, posés par des déclencheurs (triggers),
--      parce qu'une règle RLS ne peut pas comparer l'ancienne et la nouvelle
--      valeur d'une colonne.
-- ============================================================================

alter table public.pressings enable row level security;
alter table public.profils   enable row level security;
alter table public.reglages  enable row level security;
alter table public.clients   enable row level security;
alter table public.tickets   enable row level security;
alter table public.depenses  enable row level security;
alter table public.caisse    enable row level security;

-- ----------------------------------------------------------------------------
--  La boutique : lecture seule pour tout le monde, écriture par le service.
-- ----------------------------------------------------------------------------
drop policy if exists pressings_lecture on public.pressings;
create policy pressings_lecture on public.pressings
  for select using (id = app.mon_pressing());

-- ----------------------------------------------------------------------------
--  Les personnes : chacun voit son équipe. Seul le service Node crée ou
--  retire un compte (il utilise la clef service_role, qui passe outre ces
--  règles) ; le gérant peut renommer et changer un rôle.
-- ----------------------------------------------------------------------------
drop policy if exists profils_lecture on public.profils;
create policy profils_lecture on public.profils
  for select using (pressing_id = app.mon_pressing());

drop policy if exists profils_gerant on public.profils;
create policy profils_gerant on public.profils
  for update using (pressing_id = app.mon_pressing() and app.est_gerant())
  with check (pressing_id = app.mon_pressing());

-- ----------------------------------------------------------------------------
--  Les réglages : tout le monde lit (l'application a besoin des tarifs),
--  seul le gérant écrit.
-- ----------------------------------------------------------------------------
drop policy if exists reglages_lecture on public.reglages;
create policy reglages_lecture on public.reglages
  for select using (pressing_id = app.mon_pressing());

drop policy if exists reglages_ecriture on public.reglages;
create policy reglages_ecriture on public.reglages
  for all using (pressing_id = app.mon_pressing() and app.est_gerant())
  with check (pressing_id = app.mon_pressing() and app.est_gerant());

-- ----------------------------------------------------------------------------
--  Clients, tickets, dépenses, caisse : tout le monde lit et écrit dans sa
--  boutique. Les restrictions fines sont posées plus bas par les déclencheurs.
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['clients', 'tickets', 'depenses', 'caisse'] loop
    execute format('drop policy if exists %I_lecture on public.%I', t, t);
    execute format('create policy %I_lecture on public.%I for select
                    using (pressing_id = app.mon_pressing())', t, t);

    execute format('drop policy if exists %I_ajout on public.%I', t, t);
    execute format('create policy %I_ajout on public.%I for insert
                    with check (pressing_id = app.mon_pressing())', t, t);

    execute format('drop policy if exists %I_modif on public.%I', t, t);
    execute format('create policy %I_modif on public.%I for update
                    using (pressing_id = app.mon_pressing())
                    with check (pressing_id = app.mon_pressing())', t, t);
    -- Pas de politique « delete » : on ne supprime jamais vraiment une ligne,
    -- on remplit « deleted_at ». Les tablettes hors ligne doivent apprendre
    -- la suppression en se synchronisant.
  end loop;
end $$;

-- ----------------------------------------------------------------------------
--  Actes réservés au gérant.
--
--  Supprimer un ticket, un client ou une dépense revient à poser « deleted_at ».
--  Une règle RLS ne voit pas l'ancienne valeur ; un déclencheur, si.
-- ----------------------------------------------------------------------------
create or replace function app.suppression_reservee() returns trigger
  language plpgsql security definer set search_path = public, app
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null and not app.est_gerant() then
    raise exception 'Seul le gérant peut supprimer. (%)', tg_table_name
      using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['clients', 'tickets', 'depenses', 'caisse'] loop
    execute format('drop trigger if exists suppression_reservee on public.%I', t);
    execute format('create trigger suppression_reservee before update on public.%I
                    for each row execute function app.suppression_reservee()', t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
--  Annuler une étape ou un paiement est aussi réservé au gérant.
--
--  « revenir en arrière » = repasser un ticket de livré à prêt, ou de prêt à
--  en cours. Retirer un paiement = la liste des paiements raccourcit.
--  Ces deux gestes effacent une trace comptable : la base les refuse à un
--  employé, exactement comme l'écran les lui refuse.
-- ----------------------------------------------------------------------------
create or replace function app.retour_arriere_reserve() returns trigger
  language plpgsql security definer set search_path = public, app
as $$
declare
  rang constant jsonb := '{"encours":0,"pret":1,"livre":2}'::jsonb;
begin
  if app.est_gerant() then
    return new;
  end if;
  if (rang ->> new.statut)::int < (rang ->> old.statut)::int then
    raise exception 'Seul le gérant peut annuler une étape.' using errcode = '42501';
  end if;
  if jsonb_array_length(new.pay) < jsonb_array_length(old.pay) then
    raise exception 'Seul le gérant peut annuler un paiement.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists retour_arriere_reserve on public.tickets;
create trigger retour_arriere_reserve before update on public.tickets
  for each row execute function app.retour_arriere_reserve();

-- ----------------------------------------------------------------------------
--  Les photos des vêtements.
--  Un dossier par boutique : la règle vérifie que le premier morceau du
--  chemin est bien l'identifiant de la boutique de la personne connectée.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
  values ('photos', 'photos', false)
  on conflict (id) do nothing;

drop policy if exists photos_lecture on storage.objects;
create policy photos_lecture on storage.objects
  for select using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = app.mon_pressing()::text
  );

drop policy if exists photos_ajout on storage.objects;
create policy photos_ajout on storage.objects
  for insert with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = app.mon_pressing()::text
  );

drop policy if exists photos_suppression on storage.objects;
create policy photos_suppression on storage.objects
  for delete using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = app.mon_pressing()::text
    and app.est_gerant()
  );
