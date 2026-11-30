-- Vérifie que les règles de sécurité refusent vraiment ce qu'elles doivent
-- refuser.
--
-- Attention à un piège : sous RLS, une requête interdite ne lève pas toujours
-- une erreur. Souvent elle ne voit simplement aucune ligne et n'en modifie
-- aucune, en silence. On compte donc AUSSI les lignes touchées : « refusé »
-- veut dire « erreur levée OU aucune ligne modifiée ».

\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

grant usage on schema public, app, storage to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema storage to authenticated;
grant execute on all functions in schema public, app, storage to authenticated;

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'gerant@rk.test'),
  ('22222222-2222-2222-2222-222222222222', 'employe@rk.test'),
  ('33333333-3333-3333-3333-333333333333', 'autre@ailleurs.test');

select public.creer_pressing('RK GROUP', '11111111-1111-1111-1111-111111111111', 'Bernard') as rk \gset
select public.creer_pressing('Pressing du coin', '33333333-3333-3333-3333-333333333333', 'Autre') as ailleurs \gset

insert into public.profils (id, pressing_id, nom, role)
  values ('22222222-2222-2222-2222-222222222222', :'rk', 'Ama', 'employe');

set role authenticated;
set "test.utilisateur" = '11111111-1111-1111-1111-111111111111';
insert into public.tickets (id, num, date, statut, total, pay, client)
  values ('t-livre', 1001, current_date, 'livre', 2000,
          '[{"d":"2026-11-30","m":2000,"mode":"Espèces","k":"avance"}]'::jsonb,
          '{"nom":"Kossi"}'::jsonb);
insert into public.tickets (id, num, date, statut, total, client)
  values ('t-cours', 1002, current_date, 'encours', 1500, '{"nom":"Ama"}'::jsonb);
insert into public.clients (id, nom) values ('c-rk', 'Kossi Adjovi');
reset role;

set role authenticated;
set "test.utilisateur" = '33333333-3333-3333-3333-333333333333';
insert into public.tickets (id, num, date, statut, total, client)
  values ('t-ailleurs', 5001, current_date, 'encours', 9999, '{"nom":"Inconnu"}'::jsonb);
reset role;

-- Le juge : une requête est « refusée » si elle lève une erreur OU si elle ne
-- touche aucune ligne. C'est ce second cas qui trompe le plus souvent.
create or replace function pg_temp.essai(intitule text, attendu text, requete text)
  returns text language plpgsql as $$
declare n integer; obtenu text; motif text;
begin
  begin
    execute requete;
    get diagnostics n = row_count;
    if n = 0 then obtenu := 'refuse'; motif := 'aucune ligne touchée';
    else obtenu := 'passe'; motif := n || ' ligne(s)';
    end if;
  exception when others then
    obtenu := 'refuse'; motif := 'erreur ' || sqlstate;
  end;
  return case when obtenu = attendu then 'OK    ' else 'ECHEC ' end
         || rpad(intitule, 58) || attendu || ' → ' || obtenu || ' (' || motif || ')';
end $$;

-- ================================ l'employé ================================
set role authenticated;
set "test.utilisateur" = '22222222-2222-2222-2222-222222222222';

select 'employé : voit ' || count(*) || ' ticket(s), dont ' ||
       count(*) filter (where id = 't-ailleurs') || ' d''une autre boutique'
from public.tickets;

select pg_temp.essai('employé : enregistrer un dépôt', 'passe',
  $q$insert into public.tickets (id, num, date, statut, total, client)
     values ('t-neuf', 1003, current_date, 'encours', 500, '{"nom":"Test"}'::jsonb)$q$);
select pg_temp.essai('employé : encaisser', 'passe',
  $q$update public.tickets set pay = pay || '[{"d":"2026-11-30","m":500}]'::jsonb where id = 't-cours'$q$);
select pg_temp.essai('employé : marquer prêt', 'passe',
  $q$update public.tickets set statut = 'pret' where id = 't-cours'$q$);
select pg_temp.essai('employé : SUPPRIMER un ticket', 'refuse',
  $q$update public.tickets set deleted_at = now() where id = 't-cours'$q$);
select pg_temp.essai('employé : revenir en arrière', 'refuse',
  $q$update public.tickets set statut = 'pret' where id = 't-livre'$q$);
select pg_temp.essai('employé : annuler un paiement', 'refuse',
  $q$update public.tickets set pay = '[]'::jsonb where id = 't-livre'$q$);
select pg_temp.essai('employé : changer les tarifs', 'refuse',
  $q$update public.reglages set data = '{"tarifs":[]}'::jsonb$q$);
select pg_temp.essai('employé : supprimer un client', 'refuse',
  $q$update public.clients set deleted_at = now() where id = 'c-rk'$q$);
select pg_temp.essai('employé : effacer une ligne pour de bon', 'refuse',
  $q$delete from public.tickets where id = 't-cours'$q$);
select pg_temp.essai('employé : écrire dans une AUTRE boutique', 'refuse',
  $q$update public.tickets set total = 1 where id = 't-ailleurs'$q$);
select pg_temp.essai('employé : se nommer gérant', 'refuse',
  $q$update public.profils set role = 'gerant' where id = auth.uid()$q$);

-- preuves par la donnée, pas seulement par le verdict
select 'preuve : les tarifs sont-ils restés vides ? ' ||
       (select coalesce(data ->> 'tarifs', 'vide') from public.reglages);
select 'preuve : le ticket d''à côté vaut toujours ' ||
       coalesce((select total::text from public.tickets where id = 't-ailleurs'), 'invisible');
reset role;

-- ================================= le gérant ===============================
set role authenticated;
set "test.utilisateur" = '11111111-1111-1111-1111-111111111111';

select pg_temp.essai('gérant : changer les tarifs', 'passe',
  $q$update public.reglages set data = '{"tarifs":[{"a":"Chemise","p":500}]}'::jsonb$q$);
select pg_temp.essai('gérant : revenir en arrière', 'passe',
  $q$update public.tickets set statut = 'pret' where id = 't-livre'$q$);
select pg_temp.essai('gérant : annuler un paiement', 'passe',
  $q$update public.tickets set pay = '[]'::jsonb where id = 't-livre'$q$);
select pg_temp.essai('gérant : supprimer un ticket', 'passe',
  $q$update public.tickets set deleted_at = now() where id = 't-cours'$q$);
select pg_temp.essai('gérant : numéro de ticket en double', 'refuse',
  $q$insert into public.tickets (id, num, date, total, client)
     values ('t-double', 1001, current_date, 10, '{}'::jsonb)$q$);
select pg_temp.essai('gérant : écrire dans une AUTRE boutique', 'refuse',
  $q$update public.tickets set total = 1 where id = 't-ailleurs'$q$);

select 'gérant : prochain numéro libre = ' || public.prochain_numero();
select 'gérant : la synchronisation rapporte ' ||
       jsonb_array_length(public.changements('-infinity') -> 'tickets') || ' ticket(s), ' ||
       jsonb_array_length(public.changements('-infinity') -> 'clients') || ' client(s)';
select 'gérant : ticket supprimé encore transmis à la synchronisation = ' ||
       (select count(*) from public.tickets where deleted_at is not null);
select 'gérant : résultat du mois = ' ||
       coalesce((select resultat::text from public.v_mois limit 1), 'aucun');
reset role;

-- ============================== l'autre boutique ===========================
set role authenticated;
set "test.utilisateur" = '33333333-3333-3333-3333-333333333333';
select 'autre boutique : voit ' || count(*) || ' ticket(s) de RK (doit être 0)'
from public.tickets where id in ('t-livre', 't-cours', 't-neuf');
select 'autre boutique : la synchronisation lui donne ' ||
       jsonb_array_length(public.changements('-infinity') -> 'tickets') || ' ticket(s) (le sien)';
reset role;
