\pset tuples_only on
\pset format unaligned
set role authenticated;
set "test.utilisateur" = '11111111-1111-1111-1111-111111111111';
insert into public.tickets (id, num, date, statut, total, pay, lines, client) values
 ('v1', 2001, current_date, 'livre', 3000,
  jsonb_build_array(jsonb_build_object('d', current_date, 'm', 2000, 'mode', 'Espèces'),
                    jsonb_build_object('d', current_date, 'm', 500, 'mode', 'Flooz')),
  '[{"a":"Chemise","q":3,"p":500},{"a":"Drap","q":1,"p":1000}]'::jsonb,
  '{"id":"c-rk","nom":"Kossi Adjovi","tel":"90112233"}'::jsonb);
insert into public.depenses (id, date, cat, descr, m, mode) values ('d1', current_date, 'Produits', 'Lessive', 1200, 'Espèces');
select 'vue encaissé/jour : ' || string_agg(mode || '=' || recu, ', ' order by mode) from public.v_encaisse_jour;
select 'vue impayés     : ' || coalesce(string_agg(client || ' doit ' || doit, ', '), 'aucun') from public.v_impayes;
select 'vue mois        : encaissé ' || encaisse || ', dépenses ' || depenses || ', résultat ' || resultat from public.v_mois;
select 'vue articles    : ' || string_agg(article || ' x' || pieces, ', ' order by article) from public.v_articles;
select case when (select resultat from public.v_mois limit 1) = 1300
       then 'OK    résultat du mois juste (2500 encaissés - 1200 dépensés = 1300)'
       else 'ECHEC résultat du mois' end;
select case when (select doit from public.v_impayes where client = 'Kossi Adjovi') = 500
       then 'OK    reste du juste (3000 - 2500 = 500)' else 'ECHEC reste du' end;
select case when (select pieces from public.v_articles where article = 'Chemise') = 3
       then 'OK    comptage des articles juste' else 'ECHEC comptage des articles' end;
reset role;
