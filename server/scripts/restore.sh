#!/bin/bash
# Puts a copy made by backup.sh in a NEW and EMPTY Supabase project, whose tables were made by `npm run migrate`.
#
#   BACKUP_PASSWORD=... DATABASE_URL=postgres://postgres... server/scripts/restore.sh FOLDER [--remote]
#
# The records go in whole or not at all. The photos follow, to the linked project with `--remote`: link the new one first
# (`npx supabase link`). If they stop half way, run it again with ONLY_PHOTOS=1.
set -euo pipefail
umask 077
: "${BACKUP_PASSWORD:?is missing}" "${DATABASE_URL:?is missing}"
folder=${1:?say where the copy is}
to=${2:-}
# The photos go where the Supabase tools point, which after a backup is still the old project. Both must be the same one.
case "$to" in
  --remote)
    ref=${SUPABASE_PROJECT_ID:-$(cat supabase/.temp/project-ref 2>/dev/null || true)}
    [ -n "$ref" ] && [[ "$DATABASE_URL" == *"$ref"* ]] || { echo "DATABASE_URL is not the linked project (${ref:-none}): npx supabase link" >&2; exit 1; } ;;
  '') [[ "$DATABASE_URL" =~ @(localhost|127\.0\.0\.1)[:/] ]] || { echo 'DATABASE_URL is not on this computer: use --remote' >&2; exit 1; } ;;
  *) echo "I do not know $to" >&2; exit 1 ;;
esac
(cd "$folder" && shasum -a 256 --check --quiet SHA256SUMS)
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
open() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSWORD -in "$folder/$1.enc"; }
sql() { docker run --rm -i --network host -e DATABASE_URL postgres:17-alpine sh -c 'exec psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -qAt'; }

if [ -z "${ONLY_PHOTOS:-}" ]; then
  [ "$(echo 'select count(*) from auth.users' | sql)" = 0 ] || { echo 'That project already has people in it' >&2; exit 1; }
  # The migrations made the photo bucket. The list of photos is left out: it is made again as each one is sent.
  {
    echo 'begin; set local session_replication_role = replica; delete from storage.buckets;'
    open data.sql | sed '/^COPY "storage"."objects"/,/^\\\.$/d'
    echo 'commit;'
  } | sql > /dev/null
fi
open photos.tar | tar -xf - -C "$work"
for person in "$work"/photos/*/; do
  [ -d "$person" ] || continue
  npx supabase storage cp --recursive --experimental ${to:+"$to"} "${person%/}" ss:///horus-profile-photos > /dev/null \
    || { echo 'The records are in, but not every photo. Run it again with ONLY_PHOTOS=1' >&2; exit 1; }
done
echo "Restored: $(echo 'select count(*) from auth.users' | sql) accounts, $(echo 'select count(*) from public.within_wellness' | sql) records, $(echo 'select count(*) from storage.objects' | sql) photos"
