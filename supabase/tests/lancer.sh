#!/usr/bin/env bash
# Vérifie la base de données sans toucher à Supabase.
#
# Un PostgreSQL jetable est lancé dans Docker, le schéma y est chargé, puis on
# vérifie que les règles de sécurité refusent bien ce qu'elles doivent refuser
# et que les documents de l'application font l'aller-retour sans perte.
#
#   ./supabase/tests/lancer.sh
#
# Le conteneur est supprimé à la fin.

set -euo pipefail
cd "$(dirname "$0")/../.."

CONTENEUR=rk-pg-test
echo "→ PostgreSQL jetable"
docker rm -f "$CONTENEUR" >/dev/null 2>&1 || true
docker run -d --name "$CONTENEUR" -e POSTGRES_PASSWORD=test -e POSTGRES_DB=rk postgres:16-alpine >/dev/null

for _ in $(seq 1 60); do
  docker exec "$CONTENEUR" pg_isready -U postgres -d rk 2>/dev/null | grep -q accepting && break
  sleep 1
done

echo "→ chargement du schéma"
for f in supabase/tests/00-stub-supabase.sql supabase/01-schema.sql supabase/02-securite.sql supabase/03-sync-et-rapports.sql; do
  docker cp "$f" "$CONTENEUR:/tmp/$(basename "$f")" >/dev/null
  docker exec "$CONTENEUR" psql -U postgres -d rk -v ON_ERROR_STOP=1 -q -f "/tmp/$(basename "$f")" >/dev/null
done

echo
echo "→ les règles de sécurité"
docker cp supabase/tests/test-securite.sql "$CONTENEUR:/tmp/" >/dev/null
docker exec "$CONTENEUR" psql -U postgres -d rk -f /tmp/test-securite.sql 2>&1 |
  grep -E "^(OK|ECHEC|employé|gérant|autre|preuve)" || true

echo
echo "→ les rapports"
docker cp supabase/tests/test-vues.sql "$CONTENEUR:/tmp/" >/dev/null
docker exec "$CONTENEUR" psql -U postgres -d rk -f /tmp/test-vues.sql 2>&1 |
  grep -E "^(OK|ECHEC|vue)" || true

echo
echo "→ la traduction document ↔ ligne (sans base)"
node supabase/tests/test-mapping.mjs 2>&1 | grep -E "^(OK|ECHEC)" | tail -5
node supabase/tests/test-mapping.mjs >/dev/null 2>&1 && echo "   (28 contrôles au vert)"

echo
echo "→ de l'application à PostgreSQL et retour"
RK_CONTENEUR="$CONTENEUR" node supabase/tests/test-bout-en-bout.mjs 2>&1 | grep -E "^(OK|ECHEC|  )" || true

echo
docker rm -f "$CONTENEUR" >/dev/null
echo "✓ terminé, conteneur supprimé"
