#!/bin/bash
# A locked copy of everything a Supabase project holds of its people: accounts, records and photos.
#
#   BACKUP_PASSWORD=... server/scripts/backup.sh NEW_FOLDER [--remote]
#
# With `--remote` it copies the linked project (`npx supabase link`), without it the one on this computer. It needs Docker.
# It is everybody's health data: keep the folder out of the repository, and delete it when it is no longer needed.
set -euo pipefail
umask 077
: "${BACKUP_PASSWORD:?is missing}"
folder=${1:?say where to put the copy}
from=${2:-}
[ -z "$from" ] || [ "$from" = --remote ] || { echo "I do not know $from" >&2; exit 1; }
mkdir -p "$folder"
# A copy that fails half way must not have written over the last good one.
[ -z "$(ls -A "$folder")" ] || { echo "$folder is not empty: give each copy its own folder" >&2; exit 1; }
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
lock() { openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSWORD -out "$folder/$1.enc"; }
open() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSWORD -in "$folder/$1.enc"; }

npx supabase db dump ${from:+"$from"} | lock schema.sql
npx supabase db dump ${from:+"$from"} --data-only --use-copy | lock data.sql
listed=$(open data.sql | sed -n '/^COPY "storage"."objects"/,/^\\\.$/p' | grep -c 'horus-profile-photos' || true)
# With no photos at all there is nothing to ask for, and asking fails.
if [ "$listed" = 0 ]; then mkdir "$work/photos"; else
  npx supabase storage cp --recursive --experimental ${from:+"$from"} ss:///horus-profile-photos "$work/photos" >&2
fi
tar -cf - -C "$work" photos | lock photos.tar

# What was written opens, is whole, and has as many photos as the records say.
open data.sql | tail -n 5 | grep -q 'RESET ALL' || { echo 'The copy of the records is not whole' >&2; exit 1; }
copied=$(open photos.tar | tar -tf - | grep -vc '/$' || true)
[ "$listed" = "$copied" ] || { echo "Photos: $listed in the records, $copied copied" >&2; exit 1; }
(cd "$folder" && shasum -a 256 ./*.enc > SHA256SUMS)
echo "Copied: $(open data.sql | grep -c '^COPY') tables, $copied photos"
