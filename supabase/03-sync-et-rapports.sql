-- ============================================================================
--  RK GROUP Pressing — fichier 3 sur 3 : synchronisation et rapports.
-- ============================================================================

-- ----------------------------------------------------------------------------
--  « Qu'est-ce qui a changé depuis telle heure ? »
--
--  C'est la seule question que pose une tablette qui se reconnecte. Une seule
--  requête rapporte les lignes modifiées de toutes les tables, suppressions
--  comprises, plus l'heure du serveur — c'est elle qui fera foi au prochain
--  appel, jamais l'horloge de la tablette, qui peut être fausse.
-- ----------------------------------------------------------------------------
create or replace function public.changements(depuis timestamptz default '-infinity')
  returns jsonb
  language sql stable security invoker set search_path = public, app
as $$
  select jsonb_build_object(
    'serveur',  now(),
    'reglages', coalesce((select jsonb_agg(to_jsonb(r)) from public.reglages r
                          where r.pressing_id = app.mon_pressing() and r.maj_le > depuis), '[]'::jsonb),
    'clients',  coalesce((select jsonb_agg(to_jsonb(c)) from public.clients c
                          where c.pressing_id = app.mon_pressing() and c.maj_le > depuis), '[]'::jsonb),
    'tickets',  coalesce((select jsonb_agg(to_jsonb(t)) from public.tickets t
                          where t.pressing_id = app.mon_pressing() and t.maj_le > depuis), '[]'::jsonb),
    'depenses', coalesce((select jsonb_agg(to_jsonb(d)) from public.depenses d
                          where d.pressing_id = app.mon_pressing() and d.maj_le > depuis), '[]'::jsonb),
    'caisse',   coalesce((select jsonb_agg(to_jsonb(k)) from public.caisse k
                          where k.pressing_id = app.mon_pressing() and k.maj_le > depuis), '[]'::jsonb),
    'profils',  coalesce((select jsonb_agg(to_jsonb(p)) from public.profils p
                          where p.pressing_id = app.mon_pressing() and p.maj_le > depuis), '[]'::jsonb)
  )
$$;

-- ----------------------------------------------------------------------------
--  Le numéro de ticket libre.
--
--  Deux tablettes hors ligne peuvent choisir le même numéro. À la
--  synchronisation, la base refuse le doublon ; la tablette demande alors un
--  numéro libre et renumérote son ticket.
-- ----------------------------------------------------------------------------
create or replace function public.prochain_numero()
  returns integer
  language sql stable security invoker set search_path = public, app
as $$
  select coalesce(max(num), coalesce((select (data ->> 'start')::int from public.reglages
                                      where pressing_id = app.mon_pressing()), 1000)) + 1
  from public.tickets where pressing_id = app.mon_pressing()
$$;

-- ----------------------------------------------------------------------------
--  Mise en route : créer la boutique et son premier gérant.
--  Appelée une seule fois par le service Node, avec la clef service_role.
-- ----------------------------------------------------------------------------
create or replace function public.creer_pressing(nom_pressing text, utilisateur uuid, nom_gerant text)
  returns uuid
  language plpgsql security definer set search_path = public, app
as $$
declare p uuid;
begin
  insert into public.pressings (nom) values (nom_pressing) returning id into p;
  insert into public.profils (id, pressing_id, nom, role) values (utilisateur, p, nom_gerant, 'gerant');
  insert into public.reglages (pressing_id, data) values (p, '{}'::jsonb);
  return p;
end;
$$;
revoke execute on function public.creer_pressing(text, uuid, text) from anon, authenticated;

-- ----------------------------------------------------------------------------
--  Rapports. Le gérant les lit depuis l'application ou depuis Supabase ;
--  ils ne recalculent rien que l'application ne sache déjà faire, mais ils
--  le font côté serveur, sur l'ensemble des tablettes.
-- ----------------------------------------------------------------------------

-- Argent réellement encaissé, jour par jour, tous modes confondus.
create or replace view public.v_encaisse_jour
with (security_invoker = true) as
  select t.pressing_id,
         (p ->> 'd')::date            as jour,
         p ->> 'mode'                 as mode,
         sum((p ->> 'm')::numeric)::int as recu
  from public.tickets t, jsonb_array_elements(t.pay) p
  where t.deleted_at is null
  group by 1, 2, 3;

-- Ce que chaque client doit encore.
create or replace view public.v_impayes
with (security_invoker = true) as
  select t.pressing_id,
         t.client ->> 'id'   as client_id,
         t.client ->> 'nom'  as client,
         t.client ->> 'tel'  as tel,
         count(*)            as tickets,
         sum(t.total - coalesce((select sum((p ->> 'm')::numeric)
                                 from jsonb_array_elements(t.pay) p), 0))::int as doit
  from public.tickets t
  where t.deleted_at is null
  group by 1, 2, 3, 4
  having sum(t.total - coalesce((select sum((p ->> 'm')::numeric)
                                 from jsonb_array_elements(t.pay) p), 0)) > 0;

-- Résultat du mois : encaissé moins dépenses.
create or replace view public.v_mois
with (security_invoker = true) as
  with recu as (
    select t.pressing_id, date_trunc('month', (p ->> 'd')::date) as mois,
           sum((p ->> 'm')::numeric)::int as encaisse
    from public.tickets t, jsonb_array_elements(t.pay) p
    where t.deleted_at is null
    group by 1, 2
  ), sorti as (
    select d.pressing_id, date_trunc('month', d.date) as mois, sum(d.m)::int as depenses
    from public.depenses d where d.deleted_at is null
    group by 1, 2
  )
  select coalesce(r.pressing_id, s.pressing_id)        as pressing_id,
         coalesce(r.mois, s.mois)::date                as mois,
         coalesce(r.encaisse, 0)                       as encaisse,
         coalesce(s.depenses, 0)                       as depenses,
         coalesce(r.encaisse, 0) - coalesce(s.depenses, 0) as resultat
  from recu r full outer join sorti s
    on r.pressing_id = s.pressing_id and r.mois = s.mois;

-- Vêtements les plus déposés, pour ajuster la grille tarifaire.
create or replace view public.v_articles
with (security_invoker = true) as
  select t.pressing_id,
         l ->> 'a'                       as article,
         sum((l ->> 'q')::numeric)::int  as pieces,
         sum((l ->> 'q')::numeric * (l ->> 'p')::numeric)::int as facture
  from public.tickets t, jsonb_array_elements(t.lines) l
  where t.deleted_at is null
  group by 1, 2;
