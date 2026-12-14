#!/usr/bin/env bash
# Downloads and unpacks the Tatoeba files that scripts/import-tatoeba.mjs needs.
# Usage: scripts/download-tatoeba.sh <data-dir> <learn3> <native3> [<native3> ...]
# Example: scripts/download-tatoeba.sh data ita eng spa fra
set -euo pipefail
dir="$1"; learn="$2"; shift 2
base="https://downloads.tatoeba.org/exports/per_language"
mkdir -p "$dir"
get() { # url, output file
  [ -f "$dir/$2" ] && return
  curl -sSfL "$1" | bunzip2 > "$dir/$2.tmp" && mv "$dir/$2.tmp" "$dir/$2"
  echo "downloaded $2"
}
get "$base/$learn/${learn}_sentences_detailed.tsv.bz2" "${learn}_sentences_detailed.tsv"
for native in "$@"; do
  get "$base/$native/${native}_sentences_detailed.tsv.bz2" "${native}_sentences_detailed.tsv"
  get "$base/$learn/${learn}-${native}_links.tsv.bz2" "${learn}-${native}_links.tsv"
done
